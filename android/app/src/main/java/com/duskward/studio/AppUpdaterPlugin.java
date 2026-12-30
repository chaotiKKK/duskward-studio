package com.duskward.studio;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * In-app Android updater: downloads the release APK inside the app, reports progress,
 * starts the system installer and sends the user to the install permission page when needed.
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private static final String INSTALL_ACTION = "com.duskward.studio.INSTALL_RESULT";
    private static final int MAX_REDIRECTS = 8;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean cancelled = new AtomicBoolean(false);
    private volatile HttpURLConnection activeConnection;
    private volatile boolean downloading = false;
    private boolean awaitingPermission = false;
    private BroadcastReceiver installReceiver;

    @Override
    public void load() {
        installReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    emitInstall("confirming", "");
                    Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (confirm != null) {
                        confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        try {
                            getContext().startActivity(confirm);
                        } catch (Exception e) {
                            emitInstall("error", "Could not open the installer: " + e.getMessage());
                        }
                    }
                    return;
                }
                if (status == PackageInstaller.STATUS_SUCCESS) {
                    emitInstall("installed", "");
                    return;
                }
                String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
                if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
                    emitInstall("cancelled", msg != null ? msg : "");
                } else {
                    emitInstall("error", msg != null && !msg.isEmpty() ? msg : "Install failed (code " + status + ")");
                }
            }
        };
        IntentFilter filter = new IntentFilter(INSTALL_ACTION);
        if (Build.VERSION.SDK_INT >= 33) {
            getContext().registerReceiver(installReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().registerReceiver(installReceiver, filter);
        }
    }

    @Override
    protected void handleOnResume() {
        if (awaitingPermission && canInstallPackages()) {
            awaitingPermission = false;
            notifyListeners("permissionGranted", new JSObject());
        }
    }

    @Override
    protected void handleOnDestroy() {
        cancelled.set(true);
        if (activeConnection != null) {
            try { activeConnection.disconnect(); } catch (Exception ignored) { }
        }
        if (installReceiver != null) {
            try { getContext().unregisterReceiver(installReceiver); } catch (Exception ignored) { }
            installReceiver = null;
        }
        executor.shutdownNow();
    }

    private File updateDir() {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private File apkFile() {
        return new File(updateDir(), "update.apk");
    }

    private boolean canInstallPackages() {
        if (Build.VERSION.SDK_INT < 26) return true;
        try {
            return getContext().getPackageManager().canRequestPackageInstalls();
        } catch (Exception e) {
            return false;
        }
    }

    private void emitInstall(String status, String message) {
        JSObject data = new JSObject();
        data.put("status", status);
        data.put("message", message == null ? "" : message);
        notifyListeners("installState", data);
    }

    private static boolean isAllowedUpdateHost(String host) {
        if (host == null) return false;
        String h = host.toLowerCase(Locale.US);
        return h.equals("github.com") || h.equals("objects.githubusercontent.com") || h.equals("release-assets.githubusercontent.com") || h.endsWith(".githubusercontent.com");
    }

    @PluginMethod
    public void getInfo(PluginCall call) {
        JSObject res = new JSObject();
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            res.put("versionName", info.versionName == null ? "" : info.versionName);
            res.put("versionCode", Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode);
        } catch (Exception e) {
            res.put("versionName", "");
            res.put("versionCode", 0);
        }
        res.put("canInstall", canInstallPackages());
        call.resolve(res);
    }

    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject res = new JSObject();
        res.put("granted", canInstallPackages());
        call.resolve(res);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            awaitingPermission = true;
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            awaitingPermission = false;
            call.reject("Could not open the install permission settings: " + e.getMessage());
        }
    }

    @PluginMethod
    public void download(final PluginCall call) {
        final String urlText = call.getString("url");
        if (urlText == null || urlText.isEmpty()) {
            call.reject("Missing update URL.");
            return;
        }
        if (downloading) {
            call.reject("An update download is already running.", "busy");
            return;
        }
        downloading = true;
        cancelled.set(false);
        executor.execute(() -> {
            HttpURLConnection conn = null;
            File temp = new File(updateDir(), "update.apk.part");
            try {
                URL url = new URL(urlText);
                if (!"https".equalsIgnoreCase(url.getProtocol())) throw new IOException("Updates must use HTTPS.");
                int redirects = 0;
                while (true) {
                    if (!isAllowedUpdateHost(url.getHost())) throw new IOException("This update server is not allowed.");
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(20000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("Accept", "application/octet-stream");
                    conn.setRequestProperty("User-Agent", "DuskwardStudio-Android");
                    activeConnection = conn;
                    int code = conn.getResponseCode();
                    if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                        String location = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (location == null || ++redirects > MAX_REDIRECTS) throw new IOException("Too many redirects.");
                        url = new URL(url, location);
                        continue;
                    }
                    if (code != 200) throw new IOException("Update server answered HTTP " + code + ".");
                    break;
                }
                long total = -1;
                String len = conn.getContentLengthLong() > 0 ? String.valueOf(conn.getContentLengthLong()) : conn.getHeaderField("Content-Length");
                if (len != null) {
                    try { total = Long.parseLong(len.trim()); } catch (Exception ignored) { total = -1; }
                }
                long downloaded = 0;
                long lastEmitTime = 0;
                int lastPercent = -1;
                byte[] buf = new byte[65536];
                try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(temp)) {
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        if (cancelled.get()) throw new IOException("cancelled");
                        out.write(buf, 0, n);
                        downloaded += n;
                        long now = System.currentTimeMillis();
                        int percent = total > 0 ? (int) Math.min(100, (downloaded * 100) / total) : -1;
                        if (now - lastEmitTime >= 150 || (percent >= 0 && percent != lastPercent && percent % 5 == 0)) {
                            lastEmitTime = now;
                            lastPercent = percent;
                            JSObject p = new JSObject();
                            p.put("percent", percent);
                            p.put("downloaded", downloaded);
                            p.put("total", total);
                            notifyListeners("downloadProgress", p);
                        }
                    }
                }
                if (cancelled.get()) throw new IOException("cancelled");
                if (downloaded < 500000) throw new IOException("The downloaded update file is too small to be an app.");
                try (FileInputStream check = new FileInputStream(temp)) {
                    byte[] magic = new byte[2];
                    if (check.read(magic) != 2 || magic[0] != 'P' || magic[1] != 'K') throw new IOException("The downloaded file is not a valid APK.");
                }
                File target = apkFile();
                if (target.exists() && !target.delete()) throw new IOException("Could not replace the old update file.");
                if (!temp.renameTo(target)) throw new IOException("Could not store the downloaded update.");
                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("size", downloaded);
                res.put("needsPermission", !canInstallPackages());
                call.resolve(res);
            } catch (Exception e) {
                boolean wasCancelled = cancelled.get() || "cancelled".equals(e.getMessage());
                try { temp.delete(); } catch (Exception ignored) { }
                if (wasCancelled) call.reject("Download cancelled.", "cancelled");
                else call.reject(e.getMessage() != null ? e.getMessage() : "Update download failed.", "download_failed");
            } finally {
                downloading = false;
                activeConnection = null;
                if (conn != null) {
                    try { conn.disconnect(); } catch (Exception ignored) { }
                }
            }
        });
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        cancelled.set(true);
        if (activeConnection != null) {
            try { activeConnection.disconnect(); } catch (Exception ignored) { }
        }
        JSObject res = new JSObject();
        res.put("cancelled", true);
        call.resolve(res);
    }

    @PluginMethod
    public void install(PluginCall call) {
        File apk = apkFile();
        if (!apk.exists()) {
            call.reject("No downloaded update is ready. Download it again.", "no_file");
            return;
        }
        if (!canInstallPackages()) {
            JSObject res = new JSObject();
            res.put("needsPermission", true);
            call.resolve(res);
            return;
        }
        PackageInstaller.Session session = null;
        try {
            PackageInstaller installer = getContext().getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setSize(apk.length());
            int sessionId = installer.createSession(params);
            session = installer.openSession(sessionId);
            try (FileInputStream in = new FileInputStream(apk); OutputStream out = session.openWrite("update.apk", 0, apk.length())) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                session.fsync(out);
            }
            Intent resultIntent = new Intent(INSTALL_ACTION).setPackage(getContext().getPackageName());
            PendingIntent pending = PendingIntent.getBroadcast(getContext(), sessionId, resultIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
            session.commit(pending.getIntentSender());
            session.close();
            session = null;
            JSObject res = new JSObject();
            res.put("needsPermission", false);
            res.put("started", true);
            call.resolve(res);
        } catch (Exception e) {
            if (session != null) {
                try { session.close(); } catch (Exception ignored) { }
            }
            call.reject("Could not start the installer: " + e.getMessage(), "install_failed");
        }
    }
}
