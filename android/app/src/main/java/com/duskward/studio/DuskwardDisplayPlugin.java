package com.duskward.studio;

import android.app.Activity;
import android.view.View;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Reports the real system bar state so the web app can sync fullscreen after app switches. */
@CapacitorPlugin(name = "DuskwardDisplay")
public class DuskwardDisplayPlugin extends Plugin {

    @PluginMethod
    public void isFullscreen(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.getWindow() == null) {
            call.reject("The app is not in the foreground.");
            return;
        }
        final View decor = activity.getWindow().getDecorView();
        activity.runOnUiThread(() -> {
            WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(decor);
            boolean hidden = insets != null && !insets.isVisible(WindowInsetsCompat.Type.statusBars());
            JSObject ret = new JSObject();
            ret.put("hidden", hidden);
            call.resolve(ret);
        });
    }
}
