package ai.tanzir.mrrobot;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * On-device GGUF inference for the Android build.
 *
 * Unlike the browser path (WebLLM + WebGPU) this runs llama.cpp natively, so it
 * works on every ARM64 phone — no WebGPU, no internet, no server. The model file
 * is downloaded once into the app's private storage and then reused forever.
 *
 * All heavy work happens on background threads; token callbacks are pushed to
 * JavaScript through the normal Capacitor event bridge.
 */
@CapacitorPlugin(name = "LlamaNative")
public class LlamaNativePlugin extends Plugin {

    static {
        System.loadLibrary("mrrobot_llama");
    }

    /** Receives each decoded token piece from native code. */
    public interface TokenSink {
        void onToken(String piece);
    }

    /** Reports how much of the prompt has been prefilled. */
    public interface ProgressSink {
        void onProgress(int done, int total);
    }

    // ---- native bridge ----------------------------------------------------
    private static native long nativeLoadModel(String path, int nCtx, int nThreads, int nBatch);
    private static native void nativeFreeModel(long handle);
    private static native boolean nativeSaveState(long handle, String path);
    private static native boolean nativeRestoreState(long handle, String path);
    private static native boolean nativeLoadVisionProjector(long handle, String mmprojPath);
    private static native void nativeUnloadVisionProjector(long handle);
    private static native boolean nativeHasVision(long handle);
    private static native String nativeGenerateVision(long handle, String prompt, byte[] imageBytes, int maxTokens,
                                                      float temperature, float topP, int topK,
                                                      float repeatPenalty, int seed, TokenSink sink,
                                                      ProgressSink progress);
    private static native void nativeStop(long handle);
    private static native String nativeGenerate(long handle, String prompt, int maxTokens,
                                                float temperature, float topP, int topK,
                                                float repeatPenalty, int seed, TokenSink sink,
                                                ProgressSink progress);
    private static native String nativeModelInfo(long handle);
    private static native String nativeChatTemplate(long handle, String messages, boolean addAssistant);

    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();
    private static final Map<String, AtomicBoolean> DOWNLOAD_CANCEL = new ConcurrentHashMap<>();
    private static final Map<String, AtomicBoolean> DOWNLOAD_PAUSE = new ConcurrentHashMap<>();

    // Every model loaded through loadModel stays resident until it is
    // unloaded or deleted; `loadedModel`/`modelHandle` name the ACTIVE one
    // (the last loaded/used), which generate/chatTemplate default to.
    private final Map<String, Long> loadedHandles = new ConcurrentHashMap<>();
    private volatile long modelHandle = 0L;
    private volatile String loadedModel = "";
    private volatile PluginCall activeGenerate = null;
    private final AtomicBoolean stopRequested = new AtomicBoolean(false);

    // ---- helpers ----------------------------------------------------------
    private void setActive(String name) {
        loadedModel = name == null ? "" : name;
        Long h = loadedModel.isEmpty() ? null : loadedHandles.get(loadedModel);
        modelHandle = h == null ? 0L : h;
    }

    private void freeHandle(Long handle) {
        if (handle == null || handle == 0L) return;
        try {
            nativeStop(handle);
            nativeFreeModel(handle);
        } catch (Throwable ignored) {
            // nothing sensible to do while tearing down
        }
    }

    private void unloadOne(String name) {
        if (name == null || name.isEmpty()) return;
        Long h = loadedHandles.remove(name);
        if (h != null) {
            try { nativeSaveState(h, kvFile(name).getAbsolutePath()); trimKvDir(); } catch (Throwable ignored) {}
            freeHandle(h);
        }
        if (name.equals(loadedModel)) {
            String next = "";
            for (String n : loadedHandles.keySet()) { next = n; break; }
            setActive(next);
        }
    }

    private File modelsDir() {
        File dir = new File(getContext().getFilesDir(), "models");
        if (!dir.exists() && !dir.mkdirs()) {
            throw new IllegalStateException("Could not create the model folder");
        }
        return dir;
    }

    // One KV snapshot per model: [tokens + llama state], restored on load
    // so a restarted app / reloaded model resumes mid-conversation instead
    // of re-prefilling the whole history. Guarded everywhere — any failure
    // just falls back to a fresh prefill.
    private File kvFile(String name) {
        File dir = new File(getContext().getFilesDir(), "kv");
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return new File(dir, safeName(name) + ".kvstate");
    }

    // Bound total KV snapshot storage (256 MB, oldest first) so years of
    // model swaps cannot silently eat device space.
    private void trimKvDir() {
        try {
            File dir = new File(getContext().getFilesDir(), "kv");
            File[] files = dir.listFiles();
            if (files == null) return;
            java.util.Arrays.sort(files, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
            long total = 0;
            for (File f : files) if (f.isFile()) total += f.length();
            for (File f : files) {
                if (total <= 256L * 1024 * 1024) break;
                long len = f.length();
                if (f.delete()) total -= len;
            }
        } catch (Throwable ignored) {}
    }

    private static String safeName(String name) {
        // Only a flat file name is allowed: no path traversal, no nested dirs.
        return String.valueOf(name == null ? "" : name).replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private long totalRamMb() {
        ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
        if (am != null) am.getMemoryInfo(info);
        return info.totalMem / (1024L * 1024L);
    }

    private long availRamMb() {
        ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
        if (am != null) am.getMemoryInfo(info);
        return info.availMem / (1024L * 1024L);
    }

    // ---- plugin methods ---------------------------------------------------
    @PluginMethod
    public void info(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("native", true);
        ret.put("abi", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "unknown");
        ret.put("abis", new JSArray(Arrays.asList(Build.SUPPORTED_ABIS)));
        ret.put("cores", Runtime.getRuntime().availableProcessors());
        ret.put("totalRamMb", totalRamMb());
        ret.put("availMemMb", availRamMb());
        ret.put("android", Build.VERSION.RELEASE);
        ret.put("sdk", Build.VERSION.SDK_INT);
        ret.put("loadedModel", loadedModel);
        JSArray loadedList = new JSArray();
        for (String n : loadedHandles.keySet()) loadedList.put(n);
        ret.put("loadedModels", loadedList);
        ret.put("loadedCount", loadedHandles.size());
        ret.put("dir", modelsDir().getAbsolutePath());
        long modelsBytes = 0;
        File[] files = modelsDir().listFiles();
        if (files != null) {
            for (File f : files) if (f.isFile()) modelsBytes += f.length();
        }
        ret.put("modelsBytes", modelsBytes);
        ret.put("freeBytes", modelsDir().getUsableSpace());
        call.resolve(ret);
    }

    @PluginMethod
    public void listModels(PluginCall call) {
        JSArray list = new JSArray();
        File[] files = modelsDir().listFiles();
        if (files != null) {
            for (File f : files) {
                if (!f.isFile() || !f.getName().endsWith(".gguf")) continue;
                JSObject item = new JSObject();
                item.put("name", f.getName());
                item.put("bytes", f.length());
                item.put("modified", f.lastModified());
                item.put("loaded", loadedHandles.containsKey(f.getName()));
                item.put("active", f.getName().equals(loadedModel));
                list.put(item);
            }
        }
        JSObject ret = new JSObject();
        ret.put("models", list);
        ret.put("totalRamMb", totalRamMb());
        ret.put("cores", Runtime.getRuntime().availableProcessors());
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadModel(final PluginCall call) {
        final String url = call.getString("url");
        final String name = safeName(call.getString("name"));
        if (url == null || name.isEmpty()) {
            call.reject("url and name are required");
            return;
        }
        if (!name.endsWith(".gguf")) {
            call.reject("Model file must end with .gguf");
            return;
        }
        final AtomicBoolean cancel = new AtomicBoolean(false);
        final AtomicBoolean pause = new AtomicBoolean(false);
        final String expectedSha = call.getString("sha256", "");
        DOWNLOAD_CANCEL.put(name, cancel);
        DOWNLOAD_PAUSE.put(name, pause);
        call.setKeepAlive(true);
        WORKER.execute(() -> {
            File target = new File(modelsDir(), name);
            File part = new File(modelsDir(), name + ".part");
            final int maxAttempts = 4;
            Exception lastError = null;
            java.security.MessageDigest digest = null;
            ModelDownloadService.start(getContext(), "Mr.Robot", "Downloading " + name);
            try {
                notifyProgress(name, part.exists() ? part.length() : 0, 0,
                    part.exists() && part.length() > 0 ? "আগের ডাউনলোড থেকে রিজিউম হচ্ছে…" : "মডেল ডাউনলোড শুরু হচ্ছে…");
                for (int attempt = 1; attempt <= maxAttempts; attempt++) {
                    if (cancel.get()) throw new IllegalStateException("cancelled");
                    if (pause.get()) { resolvePaused(call, name); return; }
                    boolean pausedHit = false;
                    HttpURLConnection conn = null;
                    try {
                        long have = part.exists() ? part.length() : 0;
                        conn = (HttpURLConnection) new URL(url).openConnection();
                        conn.setInstanceFollowRedirects(true);
                        conn.setConnectTimeout(20000);
                        conn.setReadTimeout(60000);
                        conn.setRequestProperty("User-Agent", "MrRobotAndroid");
                        if (have > 0) conn.setRequestProperty("Range", "bytes=" + have + "-");
                        conn.connect();
                        int status = conn.getResponseCode();
                        if (status == 416 && have > 0) {
                            // The whole file is already on disk.
                            lastError = null;
                            break;
                        }
                        if (status != 200 && status != 206) {
                            throw new IllegalStateException("Download failed: HTTP " + status);
                        }
                        boolean resumed = status == 206;
                        if (!resumed && have > 0) {
                            // Server ignored Range: start over.
                            have = 0;
                            //noinspection ResultOfMethodCallIgnored
                            part.delete();
                        }
                        long contentLength = conn.getContentLengthLong();
                        long total = contentLength > 0 ? have + contentLength : 0;
                        long done = have;
                        // SHA-256 of the full file for the optional checksum
                        // verify: reset on a fresh start, seed with the
                        // already-downloaded .part prefix when resuming.
                        digest = null;
                        if (expectedSha != null && !expectedSha.isEmpty()) {
                            digest = java.security.MessageDigest.getInstance("SHA-256");
                            if (resumed && have > 0) {
                                byte[] pre = new byte[128 * 1024];
                                try (InputStream pin = new java.io.FileInputStream(part)) {
                                    int pn;
                                    while ((pn = pin.read(pre)) > 0) digest.update(pre, 0, pn);
                                }
                            }
                        }
                        long lastReport = 0;
                        byte[] buf = new byte[128 * 1024];
                        try (InputStream in = conn.getInputStream();
                             FileOutputStream out = new FileOutputStream(part, true)) {
                            int n;
                            while ((n = in.read(buf)) > 0) {
                                if (cancel.get()) throw new IllegalStateException("cancelled");
                                if (pause.get()) { pausedHit = true; break; }
                                out.write(buf, 0, n);
                                if (digest != null) digest.update(buf, 0, n);
                                done += n;
                                long now = System.currentTimeMillis();
                                if (now - lastReport > 250) {
                                    lastReport = now;
                                    notifyProgress(name, done, total, null);
                                }
                            }
                            out.flush();
                            out.getFD().sync();
                        }
                        if (pausedHit) { resolvePaused(call, name); return; }
                        if (total > 0 && part.length() < total) {
                            throw new IllegalStateException("সংযোগ বিচ্ছিন্ন হয়েছে");
                        }
                        lastError = null;
                        break;
                    } catch (Exception e) {
                        lastError = e;
                        if (pause.get()) { resolvePaused(call, name); return; }
                        if (cancel.get()) throw e;
                        notifyProgress(name, part.exists() ? part.length() : 0, 0,
                            "সংযোগ সমস্যা — রিট্রাই " + attempt + "/" + maxAttempts + "…");
                        try { Thread.sleep(1500L * attempt); }
                        catch (InterruptedException ie) { throw new IllegalStateException("cancelled"); }
                    } finally {
                        if (conn != null) conn.disconnect();
                    }
                }
                if (lastError != null) throw lastError;
                if (part.length() < 1024) throw new IllegalStateException("Downloaded file is empty");
                // GGUF files always start with the magic bytes "GGUF". Anything else
                // is an error page or a partial file, and would crash the loader.
                byte[] magic = new byte[4];
                try (InputStream check = new java.io.FileInputStream(part)) {
                    if (check.read(magic) != 4
                        || magic[0] != 'G' || magic[1] != 'G' || magic[2] != 'U' || magic[3] != 'F') {
                        throw new IllegalStateException("Downloaded file is not a GGUF model");
                    }
                }
                if (digest != null) {
                    StringBuilder hex = new StringBuilder();
                    for (byte b : digest.digest()) hex.append(String.format("%02x", b));
                    if (!hex.toString().equalsIgnoreCase(expectedSha)) {
                        //noinspection ResultOfMethodCallIgnored
                        part.delete();
                        throw new IllegalStateException("Checksum mismatch — download corrupted, please retry");
                    }
                }
                if (target.exists() && !target.delete()) {
                    throw new IllegalStateException("Could not replace the old model file");
                }
                if (!part.renameTo(target)) {
                    throw new IllegalStateException("Could not save the model file");
                }
                notifyProgress(name, target.length(), target.length(), "✓ ডাউনলোড সম্পন্ন");
                JSObject ret = new JSObject();
                ret.put("name", name);
                ret.put("bytes", target.length());
                ret.put("path", target.getAbsolutePath());
                call.resolve(ret);
            } catch (Exception e) {
                // Keep the .part file: the next attempt resumes from it instead
                // of downloading several GB again.
                String msg = e.getMessage() == null ? e.toString() : e.getMessage();
                if (cancel.get()) {
                    notifyProgress(name, 0, 0, "ডাউনলোড বাতিল হয়েছে");
                    call.reject("cancelled");
                } else {
                    notifyProgress(name, 0, 0, "ডাউনলোড ব্যর্থ: " + msg);
                    call.reject("Model download failed: " + msg, e);
                }
            } finally {
                DOWNLOAD_CANCEL.remove(name);
                DOWNLOAD_PAUSE.remove(name);
                ModelDownloadService.stop(getContext());
            }
        });
    }

    private void notifyProgress(String name, long received, long total, String text) {
        JSObject ev = new JSObject();
        ev.put("name", name);
        ev.put("received", received);
        ev.put("total", total);
        ev.put("ratio", total > 0 ? Math.min(1.0, (double) received / (double) total) : 0.0);
        if (text != null) ev.put("text", text);
        notifyListeners("downloadProgress", ev);
        try {
            int percent = total > 0 ? (int) Math.min(100, (received * 100) / total) : 0;
            String label = text != null ? text : (percent + "% · " + (received / (1024 * 1024)) + " MB");
            ModelDownloadService.update(getContext(), "Mr.Robot", label, percent);
        } catch (Exception ignored) {
        }
    }

    // Pausing keeps the .part file exactly where it stopped; the next
    // downloadModel() call continues from there with a Range request.
    private void resolvePaused(PluginCall call, String name) {
        File part = new File(modelsDir(), name + ".part");
        long received = part.exists() ? part.length() : 0;
        notifyProgress(name, received, 0, "⏸ ডাউনলোড pause হয়েছে — Resume চাপলে এখান থেকেই শুরু হবে");
        JSObject ret = new JSObject();
        ret.put("paused", true);
        ret.put("name", name);
        ret.put("received", received);
        call.resolve(ret);
    }

    @PluginMethod
    public void pauseDownload(PluginCall call) {
        String name = safeName(call.getString("name"));
        AtomicBoolean flag = DOWNLOAD_PAUSE.get(name);
        if (flag != null) flag.set(true);
        call.resolve();
    }

    // Discard a paused/partial download entirely (.part deleted).
    @PluginMethod
    public void discardPartial(PluginCall call) {
        String name = safeName(call.getString("name"));
        File part = new File(modelsDir(), name + ".part");
        AtomicBoolean flag = DOWNLOAD_PAUSE.get(name);
        if (flag != null) flag.set(true);
        AtomicBoolean cancelFlag = DOWNLOAD_CANCEL.get(name);
        if (cancelFlag != null) cancelFlag.set(true);
        JSObject ret = new JSObject();
        ret.put("discarded", part.exists() && part.delete());
        call.resolve(ret);
    }

    // Partial (.part) downloads on disk, so the hub can offer Resume after
    // an app restart instead of a fresh Download.
    @PluginMethod
    public void listPartials(PluginCall call) {
        JSArray arr = new JSArray();
        File[] files = modelsDir().listFiles();
        if (files != null) {
            for (File f : files) {
                String fn = f.getName();
                if (fn.endsWith(".part") && f.length() > 0) {
                    JSObject o = new JSObject();
                    o.put("name", fn.substring(0, fn.length() - ".part".length()));
                    o.put("received", f.length());
                    arr.put(o);
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("partials", arr);
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        String name = safeName(call.getString("name"));
        AtomicBoolean flag = DOWNLOAD_CANCEL.get(name);
        if (flag != null) flag.set(true);
        call.resolve();
    }

    @PluginMethod
    public void deleteModel(PluginCall call) {
        final String name = safeName(call.getString("name"));
        call.setKeepAlive(true);
        WORKER.execute(() -> {
            unloadOne(name);
            File file = new File(modelsDir(), name);
            JSObject ret = new JSObject();
            ret.put("deleted", file.exists() && file.delete());
            kvFile(name).delete();
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void loadModel(PluginCall call) {
        final String name = safeName(call.getString("name"));
        if (name.isEmpty()) {
            call.reject("name is required");
            return;
        }
        if (loadedHandles.containsKey(name)) {
            setActive(name);
            JSObject ret = new JSObject();
            ret.put("loaded", true);
            ret.put("name", name);
            ret.put("reused", true);
            ret.put("resident", true);
            call.resolve(ret);
            return;
        }
        Integer ctxOpt = call.getInt("nCtx", 2048);
        long totalRamMb0 = totalRamMb();
        int wantCtx = ctxOpt == null ? 2048 : ctxOpt;
        // RAM-aware ceiling (JS also sends tier values; this is the floor
        // guard for direct/plugin callers on small phones).
        if (totalRamMb0 > 0 && totalRamMb0 <= 4096) wantCtx = Math.min(wantCtx, 1024);
        else if (totalRamMb0 > 0 && totalRamMb0 <= 6144) wantCtx = Math.min(wantCtx, 2048);
        final int nCtx = Math.max(256, Math.min(8192, wantCtx));
        Integer threadsOpt = call.getInt("nThreads", 0);
        int wantThreads = (threadsOpt == null || threadsOpt <= 0)
            ? Math.max(2, Math.min(8, Runtime.getRuntime().availableProcessors() - 1))
            : Math.max(1, Math.min(8, threadsOpt));
        if (totalRamMb0 > 0 && totalRamMb0 <= 4096) wantThreads = Math.min(wantThreads, 2);
        else if (totalRamMb0 > 0 && totalRamMb0 <= 6144) wantThreads = Math.min(wantThreads, 4);
        final int nThreads = wantThreads;
        Integer batchOpt = call.getInt("nBatch", 512);
        int wantBatch = Math.max(128, Math.min(1024, batchOpt == null ? 512 : batchOpt));
        if (totalRamMb0 > 0 && totalRamMb0 <= 4096) wantBatch = Math.min(wantBatch, 128);
        final int nBatch = wantBatch;
        final File file = new File(modelsDir(), name);
        if (!file.exists()) {
            call.reject("Model file not found: " + name);
            return;
        }
        call.setKeepAlive(true);
        WORKER.execute(() -> {
            try {
                if (loadedHandles.containsKey(name)) {
                    setActive(name);
                    JSObject reused = new JSObject();
                    reused.put("loaded", true);
                    reused.put("name", name);
                    reused.put("reused", true);
                    reused.put("resident", true);
                    call.resolve(reused);
                    return;
                }
                long handle = nativeLoadModel(file.getAbsolutePath(), nCtx, nThreads, nBatch);
                if (handle == 0L) throw new IllegalStateException("llama.cpp could not load this model file");
                loadedHandles.put(name, handle);
                setActive(name);
                try { nativeRestoreState(handle, kvFile(name).getAbsolutePath()); } catch (Throwable ignored) {}
                JSObject ret = new JSObject();
                ret.put("loaded", true);
                ret.put("name", name);
                ret.put("nCtx", nCtx);
                ret.put("nThreads", nThreads);
                ret.put("resident", true);
                ret.put("info", nativeModelInfo(handle));
                call.resolve(ret);
            } catch (Throwable t) {
                // Other resident models stay loaded; only this load failed.
                call.reject("Model load failed: " + (t.getMessage() == null ? t.toString() : t.getMessage()));
            }
        });
    }

    @PluginMethod
    public void chatTemplate(final PluginCall call) {
        final String messages = call.getString("messages", "");
        Boolean addAssistantOpt = call.getBoolean("addAssistant", true);
        final boolean addAssistant = addAssistantOpt == null || addAssistantOpt;
        final String named = safeName(call.getString("name"));
        WORKER.execute(() -> {
            Long namedHandle = named.isEmpty() ? null : loadedHandles.get(named);
            long handle = namedHandle != null ? namedHandle : modelHandle;
            if (handle == 0L) {
                call.reject("No model loaded");
                return;
            }
            String prompt = nativeChatTemplate(handle, messages, addAssistant);
            if (prompt == null || prompt.isEmpty()) {
                call.reject("This model has no supported chat template");
                return;
            }
            JSObject ret = new JSObject();
            ret.put("prompt", prompt);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void importModel(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        startActivityForResult(call, intent, "importModelResult");
    }

    @ActivityCallback
    private void importModelResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.reject("Import cancelled");
            return;
        }
        final Uri uri = data.getData();
        call.setKeepAlive(true);
        WORKER.execute(() -> {
            String displayName = null;
            long size = -1;
            try (Cursor c = getContext().getContentResolver().query(uri, null, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    int nameIdx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    int sizeIdx = c.getColumnIndex(OpenableColumns.SIZE);
                    if (nameIdx >= 0) displayName = c.getString(nameIdx);
                    if (sizeIdx >= 0 && !c.isNull(sizeIdx)) size = c.getLong(sizeIdx);
                }
            } catch (Exception ignored) {
            }
            String name = safeName(displayName == null ? "imported.gguf" : displayName);
            if (name.isEmpty()) name = "imported.gguf";
            if (!name.toLowerCase().endsWith(".gguf")) name = name + ".gguf";
            File target = new File(modelsDir(), name);
            File part = new File(modelsDir(), name + ".part");
            try (InputStream in = getContext().getContentResolver().openInputStream(uri);
                 FileOutputStream out = new FileOutputStream(part)) {
                if (in == null) throw new IllegalStateException("Could not open the selected file");
                byte[] buf = new byte[256 * 1024];
                long done = 0;
                long last = 0;
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    done += n;
                    long now = System.currentTimeMillis();
                    if (now - last > 250) {
                        last = now;
                        JSObject ev = new JSObject();
                        ev.put("received", done);
                        ev.put("total", size);
                        notifyListeners("importProgress", ev);
                    }
                }
                out.flush();
                out.getFD().sync();
            } catch (Exception e) {
                //noinspection ResultOfMethodCallIgnored
                part.delete();
                call.reject("Import failed: " + (e.getMessage() == null ? e.toString() : e.getMessage()));
                return;
            }
            try {
                byte[] magic = new byte[4];
                try (InputStream check = new java.io.FileInputStream(part)) {
                    if (check.read(magic) != 4
                        || magic[0] != 'G' || magic[1] != 'G' || magic[2] != 'U' || magic[3] != 'F') {
                        throw new IllegalStateException("This file is not a GGUF model");
                    }
                }
                if (target.exists() && !target.delete()) {
                    throw new IllegalStateException("Could not replace the old model file");
                }
                if (!part.renameTo(target)) throw new IllegalStateException("Could not save the model file");
                JSObject ret = new JSObject();
                ret.put("name", name);
                ret.put("bytes", target.length());
                call.resolve(ret);
            } catch (Exception e) {
                //noinspection ResultOfMethodCallIgnored
                part.delete();
                call.reject("Import failed: " + (e.getMessage() == null ? e.toString() : e.getMessage()));
            }
        });
    }

    // On-device OCR for "words in photos": offline text models cannot see
    // images, but ML Kit's bundled recognizer reads the text in a photo
    // (Latin script) so the model can answer questions about receipts,
    // screenshots and documents. Fully offline — no Play Services model
    // download is involved with the bundled text-recognition artifact.
    @PluginMethod
    public void recognizeText(PluginCall call) {
        final String image = call.getString("image");
        if (image == null || image.isEmpty()) {
            call.reject("image is required");
            return;
        }
        try {
            String b64 = image;
            int comma = b64.indexOf(',');
            if (b64.startsWith("data:") && comma > 0) b64 = b64.substring(comma + 1);
            byte[] bytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
            android.graphics.Bitmap bitmap = android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (bitmap == null) {
                call.reject("Could not decode image");
                return;
            }
            com.google.mlkit.vision.common.InputImage input =
                com.google.mlkit.vision.common.InputImage.fromBitmap(bitmap, 0);
            com.google.mlkit.vision.text.TextRecognizer recognizer =
                com.google.mlkit.vision.text.TextRecognition.getClient(
                    new com.google.mlkit.vision.text.latin.TextRecognizerOptions.Builder().build());
            recognizer.process(input)
                .addOnSuccessListener(result -> {
                    JSObject ret = new JSObject();
                    ret.put("text", result.getText());
                    call.resolve(ret);
                })
                .addOnFailureListener(e -> call.reject("OCR failed: " + e.getMessage()))
                .addOnCompleteListener(task -> recognizer.close());
        } catch (Throwable t) {
            call.reject("OCR failed: " + (t.getMessage() == null ? t.toString() : t.getMessage()));
        }
    }

    @PluginMethod
    public void unloadModel(PluginCall call) {
        final String name = safeName(call.getString("name"));
        WORKER.execute(() -> {
            if (name.isEmpty()) {
                unloadNow();
            } else {
                unloadOne(name);
            }
            JSObject ret = new JSObject();
            JSArray remaining = new JSArray();
            for (String n : loadedHandles.keySet()) remaining.put(n);
            ret.put("loadedModels", remaining);
            ret.put("loadedModel", loadedModel);
            call.resolve(ret);
        });
    }

    // Vision projector (mmproj) lifecycle: loaded on demand for a resident
    // model, freed on unload. Text-only models simply never load one.
    @PluginMethod
    public void loadVisionProjector(final PluginCall call) {
        final String name = safeName(call.getString("name"));
        final String mmproj = safeName(call.getString("mmproj"));
        if (name.isEmpty() || mmproj.isEmpty()) {
            call.reject("name and mmproj are required");
            return;
        }
        call.setKeepAlive(true);
        WORKER.execute(() -> {
            Long handle = loadedHandles.get(name);
            if (handle == null) {
                call.reject("No model loaded: " + name);
                return;
            }
            File proj = new File(modelsDir(), mmproj);
            if (!proj.exists()) {
                call.reject("Vision projector file not found: " + mmproj);
                return;
            }
            boolean ready = false;
            try { ready = nativeLoadVisionProjector(handle, proj.getAbsolutePath()); } catch (Throwable ignored) {}
            JSObject ret = new JSObject();
            ret.put("ready", ready);
            ret.put("name", name);
            ret.put("mmproj", mmproj);
            if (ready) call.resolve(ret);
            else call.reject("Vision projector could not be loaded");
        });
    }

    @PluginMethod
    public void unloadVisionProjector(final PluginCall call) {
        final String name = safeName(call.getString("name"));
        WORKER.execute(() -> {
            Long handle = loadedHandles.get(name);
            if (handle != null) {
                try { nativeUnloadVisionProjector(handle); } catch (Throwable ignored) {}
            }
            call.resolve();
        });
    }

    private void unloadNow() {
        for (String name : new java.util.ArrayList<>(loadedHandles.keySet())) {
            unloadOne(name);
        }
        setActive("");
    }

    @PluginMethod
    public void generate(final PluginCall call) {
        final String namedModel = safeName(call.getString("name"));
        if (!namedModel.isEmpty() && loadedHandles.containsKey(namedModel)) {
            setActive(namedModel);
        }
        final String genModel = loadedModel;
        final long handle = modelHandle;
        if (handle == 0L) {
            call.reject("No model loaded. Download and load a model first.");
            return;
        }
        final String prompt = call.getString("prompt", "");
        if (prompt == null || prompt.isEmpty()) {
            call.reject("prompt is required");
            return;
        }
        Integer tokensOpt = call.getInt("maxTokens", 512);
        final int maxTokens = Math.max(1, Math.min(2048, tokensOpt == null ? 512 : tokensOpt));
        Float tempOpt = call.getFloat("temperature", 0.7f);
        final float temperature = clamp(tempOpt == null ? 0.7f : tempOpt, 0f, 2f);
        Float topPOpt = call.getFloat("topP", 0.95f);
        final float topP = clamp(topPOpt == null ? 0.95f : topPOpt, 0.01f, 1f);
        Integer topKOpt = call.getInt("topK", 40);
        final int topK = Math.max(1, Math.min(200, topKOpt == null ? 40 : topKOpt));
        Float repOpt = call.getFloat("repeatPenalty", 1.1f);
        final float repeatPenalty = clamp(repOpt == null ? 1.1f : repOpt, 1f, 2f);
        Integer seedOpt = call.getInt("seed", -1);
        final int seed = seedOpt == null ? -1 : seedOpt;
        if (activeGenerate != null) {
            call.reject("Already generating");
            return;
        }
        stopRequested.set(false);
        activeGenerate = call;
        call.setKeepAlive(true);
        WORKER.execute(() -> {
            final StringBuilder streamed = new StringBuilder();
            final StringBuilder pending = new StringBuilder();
            final long[] lastEmit = {0L};
            final java.util.function.Consumer<Boolean> flush = (force) -> {
                String chunk;
                synchronized (pending) {
                    if (pending.length() == 0) return;
                    long now = System.currentTimeMillis();
                    if (!force && now - lastEmit[0] < 45 && pending.length() < 24) return;
                    chunk = pending.toString();
                    pending.setLength(0);
                    lastEmit[0] = now;
                }
                if (chunk.isEmpty()) return;
                JSObject ev = new JSObject();
                ev.put("text", chunk);
                notifyListeners("token", ev);
            };
            try {
                String text = nativeGenerate(handle, prompt, maxTokens, temperature, topP, topK, repeatPenalty, seed, piece -> {
                    if (piece == null || piece.isEmpty()) return;
                    synchronized (streamed) { streamed.append(piece); }
                    synchronized (pending) { pending.append(piece); }
                    flush.accept(false);
                }, (done, total) -> {
                    JSObject ev = new JSObject();
                    ev.put("done", done);
                    ev.put("total", total);
                    notifyListeners("progress", ev);
                });
                flush.accept(true);
                try { nativeSaveState(handle, kvFile(genModel).getAbsolutePath()); trimKvDir(); } catch (Throwable ignored) {}
                JSObject ret = new JSObject();
                ret.put("text", text == null ? streamed.toString() : text);
                ret.put("stopped", stopRequested.get());
                call.resolve(ret);
            } catch (Throwable t) {
                flush.accept(true);
                String msg = t.getMessage() == null ? t.toString() : t.getMessage();
                call.reject("Generation failed: " + msg);
            } finally {
                activeGenerate = null;
                stopRequested.set(false);
            }
        });
    }

    // Multimodal generation: prompt must contain "%image%" where the photo
    // belongs (native replaces it with mtmd's marker). Image arrives as a
    // data URL; it is downscaled to <=1024px JPEG here so a 12 MP camera
    // photo doesn't blow the token/RAM budget.
    @PluginMethod
    public void generateVision(final PluginCall call) {
        final String namedModel = safeName(call.getString("name"));
        if (!namedModel.isEmpty() && loadedHandles.containsKey(namedModel)) {
            setActive(namedModel);
        }
        final String genModel = loadedModel;
        final long handle = modelHandle;
        if (handle == 0L) {
            call.reject("No model loaded. Download and load a model first.");
            return;
        }
        final String prompt = call.getString("prompt", "");
        if (prompt == null || prompt.isEmpty()) {
            call.reject("prompt is required");
            return;
        }
        final String image = call.getString("image", "");
        if (image == null || image.isEmpty()) {
            call.reject("image is required");
            return;
        }
        Integer tokensOpt = call.getInt("maxTokens", 512);
        final int maxTokens = Math.max(1, Math.min(2048, tokensOpt == null ? 512 : tokensOpt));
        Float tempOpt = call.getFloat("temperature", 0.7f);
        final float temperature = clamp(tempOpt == null ? 0.7f : tempOpt, 0f, 2f);
        Float topPOpt = call.getFloat("topP", 0.95f);
        final float topP = clamp(topPOpt == null ? 0.95f : topPOpt, 0.01f, 1f);
        Integer topKOpt = call.getInt("topK", 40);
        final int topK = Math.max(1, Math.min(200, topKOpt == null ? 40 : topKOpt));
        Float repOpt = call.getFloat("repeatPenalty", 1.1f);
        final float repeatPenalty = clamp(repOpt == null ? 1.1f : repOpt, 1f, 2f);
        Integer seedOpt = call.getInt("seed", -1);
        final int seed = seedOpt == null ? -1 : seedOpt;
        if (activeGenerate != null) {
            call.reject("Already generating");
            return;
        }
        stopRequested.set(false);
        activeGenerate = call;
        call.setKeepAlive(true);
        WORKER.execute(() -> {
            final byte[] jpeg = decodeImageToJpeg(image);
            if (jpeg == null) {
                activeGenerate = null;
                call.reject("Could not decode image");
                return;
            }
            final StringBuilder streamed = new StringBuilder();
            final StringBuilder pending = new StringBuilder();
            final long[] lastEmit = {0L};
            final java.util.function.Consumer<Boolean> flush = (force) -> {
                String chunk;
                synchronized (pending) {
                    if (pending.length() == 0) return;
                    long now = System.currentTimeMillis();
                    if (!force && now - lastEmit[0] < 45 && pending.length() < 24) return;
                    chunk = pending.toString();
                    pending.setLength(0);
                    lastEmit[0] = now;
                }
                if (chunk.isEmpty()) return;
                JSObject ev = new JSObject();
                ev.put("text", chunk);
                notifyListeners("token", ev);
            };
            try {
                String text = nativeGenerateVision(handle, prompt, jpeg, maxTokens, temperature, topP, topK, repeatPenalty, seed, piece -> {
                    if (piece == null || piece.isEmpty()) return;
                    synchronized (streamed) { streamed.append(piece); }
                    synchronized (pending) { pending.append(piece); }
                    flush.accept(false);
                }, (done, total) -> {
                    JSObject ev = new JSObject();
                    ev.put("done", done);
                    ev.put("total", total);
                    notifyListeners("progress", ev);
                });
                flush.accept(true);
                // No KV snapshot for vision turns: image embeddings are not
                // part of the text prefix model, and the next text turn
                // starts from a cleared context anyway.
                JSObject ret = new JSObject();
                ret.put("text", text == null ? streamed.toString() : text);
                ret.put("stopped", stopRequested.get());
                ret.put("vision", true);
                call.resolve(ret);
            } catch (Throwable t) {
                flush.accept(true);
                String msg = t.getMessage() == null ? t.toString() : t.getMessage();
                call.reject("Vision generation failed: " + msg);
            } finally {
                activeGenerate = null;
                stopRequested.set(false);
            }
        });
    }

    private static byte[] decodeImageToJpeg(String image) {
        try {
            String b64 = image;
            int comma = b64.indexOf(',');
            if (b64.startsWith("data:") && comma > 0) b64 = b64.substring(comma + 1);
            byte[] raw = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
            android.graphics.Bitmap bmp = android.graphics.BitmapFactory.decodeByteArray(raw, 0, raw.length);
            if (bmp == null) return null;
            int maxEdge = Math.max(bmp.getWidth(), bmp.getHeight());
            if (maxEdge > 1024) {
                float s = 1024f / maxEdge;
                bmp = android.graphics.Bitmap.createScaledBitmap(bmp, Math.max(1, Math.round(bmp.getWidth() * s)), Math.max(1, Math.round(bmp.getHeight() * s)), true);
            }
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 85, out);
            return out.toByteArray();
        } catch (Throwable t) {
            return null;
        }
    }

    private static float clamp(float v, float lo, float hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    @PluginMethod
    public void stopGeneration(PluginCall call) {
        stopRequested.set(true);
        long handle = modelHandle;
        if (handle != 0L) {
            try { nativeStop(handle); } catch (Throwable ignored) {}
        }
        call.resolve();
    }
}
