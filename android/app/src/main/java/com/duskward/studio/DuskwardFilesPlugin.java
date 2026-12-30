package com.duskward.studio;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Small native helper for the Android WebView, which cannot download blob files or
 * access the system clipboard reliably on its own.
 */
@CapacitorPlugin(name = "DuskwardFiles")
public class DuskwardFilesPlugin extends Plugin {

    private static final String FOLDER = "Duskward Studio";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void saveFile(PluginCall call) {
        final String raw = call.getString("base64", "");
        final String mime = call.getString("mime", "application/octet-stream");
        String name = call.getString("filename", "duskward-file");
        if (name == null || name.trim().isEmpty()) name = "duskward-file";
        name = name.replaceAll("[\\\\/:*?\"<>|]+", "_");
        final String filename = name;
        if (raw == null || raw.isEmpty()) {
            call.reject("The file is empty.");
            return;
        }
        executor.execute(() -> {
            try {
                String data = raw;
                int comma = data.indexOf(',');
                if (data.startsWith("data:") && comma >= 0) data = data.substring(comma + 1);
                byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    saveToDownloads(filename, mime, bytes);
                    JSObject ret = new JSObject();
                    ret.put("location", Environment.DIRECTORY_DOWNLOADS + "/" + FOLDER);
                    ret.put("filename", filename);
                    getActivity().runOnUiThread(() -> call.resolve(ret));
                } else {
                    File file = writeCacheFile(filename, bytes);
                    Uri uri = FileProvider.getUriForFile(
                        getContext(), getContext().getPackageName() + ".fileprovider", file);
                    getActivity().runOnUiThread(() -> {
                        try {
                            Intent send = new Intent(Intent.ACTION_SEND);
                            send.setType(mime);
                            send.putExtra(Intent.EXTRA_STREAM, uri);
                            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            Intent chooser = Intent.createChooser(send, "Save or share " + filename);
                            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            getContext().startActivity(chooser);
                            JSObject ret = new JSObject();
                            ret.put("location", "shared");
                            ret.put("filename", filename);
                            call.resolve(ret);
                        } catch (Exception e) {
                            call.reject("Could not open the share sheet: " + e.getMessage());
                        }
                    });
                }
            } catch (Exception e) {
                call.reject("Could not save the file: " + e.getMessage());
            }
        });
    }

    private void saveToDownloads(String filename, String mime, byte[] bytes) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + FOLDER);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("Downloads folder is not available.");
        try (OutputStream out = resolver.openOutputStream(uri)) {
            if (out == null) throw new IOException("Could not open the download file.");
            out.write(bytes);
        } catch (IOException e) {
            try { resolver.delete(uri, null, null); } catch (Exception ignored) { /* ignore */ }
            throw e;
        }
        ContentValues done = new ContentValues();
        done.put(MediaStore.MediaColumns.IS_PENDING, 0);
        resolver.update(uri, done, null, null);
    }

    private File writeCacheFile(String filename, byte[] bytes) throws IOException {
        File dir = new File(getContext().getCacheDir(), "exports");
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("Could not create the export folder.");
        File file = new File(dir, filename);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        return file;
    }

    @PluginMethod
    public void copyText(PluginCall call) {
        final String text = call.getString("text", "");
        getActivity().runOnUiThread(() -> {
            try {
                ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm == null) { call.reject("Clipboard is not available."); return; }
                cm.setPrimaryClip(ClipData.newPlainText("Duskward Studio", text));
                call.resolve();
            } catch (Exception e) {
                call.reject("Could not copy the text: " + e.getMessage());
            }
        });
    }
}
