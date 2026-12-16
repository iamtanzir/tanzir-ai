package ai.tanzir.mrrobot;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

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
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

/**
 * In-app APK updater.
 *
 * Android never allows a truly silent install for a normal app, so this plugin
 * downloads the new APK into the app cache and opens the system installer.
 * The user confirms once ("Install"), which is the maximum Android permits.
 */
@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {

    private static final String USER_AGENT = "MrRobotAndroid";
    private static final Map<String, AtomicBoolean> DOWNLOAD_CANCEL = new ConcurrentHashMap<>();
    private static final Map<String, AtomicBoolean> DOWNLOAD_PAUSE = new ConcurrentHashMap<>();
    // Last known total size of the in-flight APK download, so the UI can
    // poll downloadState() for progress even between progress events.
    private static final AtomicLong DOWNLOAD_TOTAL = new AtomicLong(0);

    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject ret = new JSObject();
        boolean allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.O
            || getContext().getPackageManager().canRequestPackageInstalls();
        ret.put("allowed", allowed);
        call.resolve(ret);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:" + getContext().getPackageName()));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void download(final PluginCall call) {
        final String url = call.getString("url");
        final String fileName = call.getString("fileName", "update.apk");
        if (url == null) {
            call.reject("url required");
            return;
        }
        final AtomicBoolean cancel = new AtomicBoolean(false);
        final AtomicBoolean pause = new AtomicBoolean(false);
        DOWNLOAD_CANCEL.put(fileName, cancel);
        DOWNLOAD_PAUSE.put(fileName, pause);
        call.setKeepAlive(true);
        new Thread(() -> {
            File apk = new File(getContext().getCacheDir(), fileName);
            File part = new File(getContext().getCacheDir(), fileName + ".part");
            final int maxAttempts = 4;
            Exception lastError = null;
            try {
                for (int attempt = 1; attempt <= maxAttempts; attempt++) {
                    if (cancel.get()) throw new IllegalStateException("cancelled");
                    if (pause.get()) { resolvePaused(call, part); return; }
                    boolean pausedHit = false;
                    HttpURLConnection conn = null;
                    try {
                        long have = part.exists() ? part.length() : 0;
                        conn = (HttpURLConnection) new URL(url).openConnection();
                        conn.setInstanceFollowRedirects(true);
                        conn.setConnectTimeout(20000);
                        conn.setReadTimeout(60000);
                        conn.setRequestProperty("User-Agent", USER_AGENT);
                        if (have > 0) conn.setRequestProperty("Range", "bytes=" + have + "-");
                        conn.connect();
                        int status = conn.getResponseCode();
                        if (status == 416 && have > 0) { lastError = null; break; }
                        if (status != 200 && status != 206) throw new IllegalStateException("HTTP " + status);
                        if (status != 206 && have > 0) {
                            // Server ignored Range: restart from zero.
                            have = 0;
                            //noinspection ResultOfMethodCallIgnored
                            part.delete();
                        }
                        long length = conn.getContentLengthLong();
                        long total = length > 0 ? have + length : 0;
                        if (total > 0) DOWNLOAD_TOTAL.set(total);
                        long done = have;
                        byte[] buf = new byte[64 * 1024];
                        try (InputStream in = conn.getInputStream();
                             FileOutputStream out = new FileOutputStream(part, true)) {
                            int n;
                            while ((n = in.read(buf)) > 0) {
                                if (cancel.get()) throw new IllegalStateException("cancelled");
                                if (pause.get()) { pausedHit = true; break; }
                                out.write(buf, 0, n);
                                done += n;
                                JSObject progress = new JSObject();
                                progress.put("received", done);
                                progress.put("total", total);
                                notifyListeners("progress", progress);
                            }
                            out.flush();
                            out.getFD().sync();
                        }
                        if (pausedHit) { resolvePaused(call, part); return; }
                        if (total > 0 && part.length() < total) throw new IllegalStateException("connection lost");
                        lastError = null;
                        break;
                    } catch (Exception e) {
                        lastError = e;
                        if (pause.get()) { resolvePaused(call, part); return; }
                        if (cancel.get()) throw e;
                        try { Thread.sleep(1500L * attempt); } catch (InterruptedException ie) { throw new IllegalStateException("cancelled"); }
                    } finally {
                        if (conn != null) conn.disconnect();
                    }
                }
                if (lastError != null) throw lastError;
                if (apk.exists() && !apk.delete()) throw new IllegalStateException("Could not replace the old APK");
                if (!part.renameTo(apk)) throw new IllegalStateException("Could not save the APK");
                JSObject ret = new JSObject();
                ret.put("path", apk.getAbsolutePath());
                ret.put("bytes", apk.length());
                call.resolve(ret);
            } catch (Exception e) {
                // Keep the .part file so the next tap resumes instead of
                // downloading the whole APK again.
                String msg = e.getMessage() == null ? e.toString() : e.getMessage();
                if (cancel.get()) call.reject("cancelled");
                else call.reject("Update download failed: " + msg, e);
            } finally {
                DOWNLOAD_CANCEL.remove(fileName);
                DOWNLOAD_PAUSE.remove(fileName);
            }
        }).start();
    }

    // Pausing keeps the .part file exactly where it stopped; the next
    // download() call continues from there with a Range request.
    private void resolvePaused(PluginCall call, File part) {
        JSObject ret = new JSObject();
        ret.put("paused", true);
        ret.put("received", part.exists() ? part.length() : 0);
        ret.put("total", DOWNLOAD_TOTAL.get());
        call.resolve(ret);
    }

    @PluginMethod
    public void pauseDownload(PluginCall call) {
        String fileName = call.getString("fileName", "update.apk");
        AtomicBoolean flag = DOWNLOAD_PAUSE.get(fileName);
        if (flag != null) flag.set(true);
        call.resolve();
    }

    @PluginMethod
    public void downloadState(PluginCall call) {
        String fileName = call.getString("fileName", "update.apk");
        File apk = new File(getContext().getCacheDir(), fileName);
        File part = new File(getContext().getCacheDir(), fileName + ".part");
        JSObject ret = new JSObject();
        ret.put("complete", apk.exists() && apk.length() > 0);
        ret.put("partial", part.exists() && part.length() > 0);
        ret.put("received", part.exists() ? part.length() : 0);
        ret.put("bytes", apk.exists() ? apk.length() : 0);
        ret.put("total", DOWNLOAD_TOTAL.get());
        call.resolve(ret);
    }

    // Which store installed this app? Play installs must update through the
    // Play Store (downloading APKs in-app violates Play policy and triggers
    // Play Protect warnings); direct/GitHub installs use the updater above.
    @PluginMethod
    public void installSource(PluginCall call) {
        String source = null;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                source = getContext().getPackageManager()
                    .getInstallSourceInfo(getContext().getPackageName())
                    .getInstallingPackageName();
            } else {
                //noinspection deprecation
                source = getContext().getPackageManager().getInstallerPackageName(getContext().getPackageName());
            }
        } catch (Exception ignored) {
        }
        JSObject ret = new JSObject();
        ret.put("source", source);
        ret.put("channel", "com.android.vending".equals(source) ? "play" : "direct");
        call.resolve(ret);
    }

    @PluginMethod
    public void openPlayStore(PluginCall call) {
        String pkg = getContext().getPackageName();
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        } catch (Exception e) {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW,
                    Uri.parse("https://play.google.com/store/apps/details?id=" + pkg));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            } catch (Exception e2) {
                call.reject("Could not open Play Store: " + e2.getMessage(), e2);
                return;
            }
        }
        JSObject ret = new JSObject();
        ret.put("opened", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        String fileName = call.getString("fileName", "update.apk");
        AtomicBoolean flag = DOWNLOAD_CANCEL.get(fileName);
        if (flag != null) flag.set(true);
        call.resolve();
    }

    // Opens the update in the system browser. Used when this build has no
    // install permission (Play Protect-clean profile): the browser is the
    // installer's source, downloads the APK and installs it itself.
    @PluginMethod
    public void openUpdateUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null) {
            call.reject("url required");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not open browser: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void install(PluginCall call) {
        String fileName = call.getString("fileName", "update.apk");
        File apk = new File(getContext().getCacheDir(), fileName);
        if (!apk.exists() || apk.length() == 0) {
            call.reject("APK not downloaded yet");
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(getContext(),
                getContext().getPackageName() + ".fileprovider", apk);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not open installer: " + e.getMessage(), e);
        }
    }
}
