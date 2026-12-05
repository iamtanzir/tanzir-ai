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
        new Thread(() -> {
            try {
                File apk = new File(getContext().getCacheDir(), fileName);
                HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(60000);
                conn.setRequestProperty("User-Agent", USER_AGENT);
                conn.connect();
                int status = conn.getResponseCode();
                if (status < 200 || status >= 300) {
                    call.reject("Download failed: HTTP " + status);
                    return;
                }
                long total = conn.getContentLengthLong();
                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(apk)) {
                    byte[] buf = new byte[64 * 1024];
                    long done = 0;
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        done += n;
                        JSObject progress = new JSObject();
                        progress.put("received", done);
                        progress.put("total", total);
                        notifyListeners("progress", progress);
                    }
                }
                JSObject ret = new JSObject();
                ret.put("path", apk.getAbsolutePath());
                ret.put("bytes", apk.length());
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Update download failed: " + e.getMessage(), e);
            }
        }).start();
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
