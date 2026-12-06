package ai.tanzir.mrrobot;

import android.app.ActivityManager;
import android.content.Context;
import android.os.Build;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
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

    // ---- native bridge ----------------------------------------------------
    private static native long nativeLoadModel(String path, int nCtx, int nThreads, int nBatch);
    private static native void nativeFreeModel(long handle);
    private static native void nativeStop(long handle);
    private static native String nativeGenerate(long handle, String prompt, int maxTokens,
                                                float temperature, float topP, int topK,
                                                float repeatPenalty, int seed, TokenSink sink);
    private static native String nativeModelInfo(long handle);

    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();
    private static final Map<String, AtomicBoolean> DOWNLOAD_CANCEL = new ConcurrentHashMap<>();

    private volatile long modelHandle = 0L;
    private volatile String loadedModel = "";
    private volatile PluginCall activeGenerate = null;
    private final AtomicBoolean stopRequested = new AtomicBoolean(false);

    // ---- helpers ----------------------------------------------------------
    private File modelsDir() {
        File dir = new File(getContext().getFilesDir(), "models");
        if (!dir.exists() && !dir.mkdirs()) {
            throw new IllegalStateException("Could not create the model folder");
        }
        return dir;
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

    // ---- plugin methods ---------------------------------------------------
    @PluginMethod
    public void info(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("native", true);
        ret.put("abi", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "unknown");
        ret.put("abis", new JSArray(Arrays.asList(Build.SUPPORTED_ABIS)));
        ret.put("cores", Runtime.getRuntime().availableProcessors());
        ret.put("totalRamMb", totalRamMb());
        ret.put("android", Build.VERSION.RELEASE);
        ret.put("sdk", Build.VERSION.SDK_INT);
        ret.put("loadedModel", loadedModel);
        ret.put("dir", modelsDir().getAbsolutePath());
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
                item.put("loaded", f.getName().equals(loadedModel));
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
        DOWNLOAD_CANCEL.put(name, cancel);
        call.setKeepAlive(true);
        WORKER.execute(() -> {
            File target = new File(modelsDir(), name);
            File part = new File(modelsDir(), name + ".part");
            HttpURLConnection conn = null;
            try {
                notifyProgress(name, 0, 0, "মডেল ডাউনলোড শুরু হচ্ছে…");
                conn = (HttpURLConnection) new URL(url).openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(60000);
                conn.setRequestProperty("User-Agent", "MrRobotAndroid");
                conn.connect();
                int status = conn.getResponseCode();
                if (status < 200 || status >= 300) {
                    throw new IllegalStateException("Download failed: HTTP " + status);
                }
                long total = conn.getContentLengthLong();
                long done = 0;
                long lastReport = 0;
                byte[] buf = new byte[128 * 1024];
                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(part)) {
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        if (cancel.get()) throw new IllegalStateException("cancelled");
                        out.write(buf, 0, n);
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
                //noinspection ResultOfMethodCallIgnored
                part.delete();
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
                if (conn != null) conn.disconnect();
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
        String name = safeName(call.getString("name"));
        if (name.equals(loadedModel)) unloadNow();
        File file = new File(modelsDir(), name);
        JSObject ret = new JSObject();
        ret.put("deleted", file.exists() && file.delete());
        call.resolve(ret);
    }

    @PluginMethod
    public void loadModel(PluginCall call) {
        final String name = safeName(call.getString("name"));
        if (name.isEmpty()) {
            call.reject("name is required");
            return;
        }
        if (name.equals(loadedModel) && modelHandle != 0L) {
            JSObject ret = new JSObject();
            ret.put("loaded", true);
            ret.put("name", name);
            ret.put("reused", true);
            call.resolve(ret);
            return;
        }
        Integer ctxOpt = call.getInt("nCtx", 2048);
        final int nCtx = Math.max(256, Math.min(8192, ctxOpt == null ? 2048 : ctxOpt));
        Integer threadsOpt = call.getInt("nThreads", 0);
        final int nThreads = (threadsOpt == null || threadsOpt <= 0)
            ? Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() - 1))
            : Math.max(1, Math.min(8, threadsOpt));
        Integer batchOpt = call.getInt("nBatch", 256);
        final int nBatch = Math.max(32, Math.min(1024, batchOpt == null ? 256 : batchOpt));
        final File file = new File(modelsDir(), name);
        if (!file.exists()) {
            call.reject("Model file not found: " + name);
            return;
        }
        call.setKeepAlive(true);
        WORKER.execute(() -> {
            try {
                unloadNow();
                long handle = nativeLoadModel(file.getAbsolutePath(), nCtx, nThreads, nBatch);
                if (handle == 0L) throw new IllegalStateException("llama.cpp could not load this model file");
                modelHandle = handle;
                loadedModel = name;
                JSObject ret = new JSObject();
                ret.put("loaded", true);
                ret.put("name", name);
                ret.put("nCtx", nCtx);
                ret.put("nThreads", nThreads);
                ret.put("info", nativeModelInfo(handle));
                call.resolve(ret);
            } catch (Throwable t) {
                unloadNow();
                call.reject("Model load failed: " + (t.getMessage() == null ? t.toString() : t.getMessage()));
            }
        });
    }

    @PluginMethod
    public void unloadModel(PluginCall call) {
        WORKER.execute(() -> {
            unloadNow();
            call.resolve();
        });
    }

    private void unloadNow() {
        long handle = modelHandle;
        modelHandle = 0L;
        loadedModel = "";
        if (handle != 0L) {
            try {
                nativeStop(handle);
                nativeFreeModel(handle);
            } catch (Throwable ignored) {
                // nothing sensible to do while tearing down
            }
        }
    }

    @PluginMethod
    public void generate(final PluginCall call) {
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
                });
                flush.accept(true);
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
