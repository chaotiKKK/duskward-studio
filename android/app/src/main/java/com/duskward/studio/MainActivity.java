package com.duskward.studio;

import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.SystemBarStyle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdaterPlugin.class);
        registerPlugin(DuskwardFilesPlugin.class);
        registerPlugin(DuskwardDisplayPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(
            this,
            SystemBarStyle.dark(Color.TRANSPARENT),
            SystemBarStyle.dark(Color.TRANSPARENT)
        );
        // Android back (button and gesture) closes dialogs, the side panel, fullscreen and
        // Play mode through the web app. Only when nothing is open does back leave the app.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = bridge != null ? bridge.getWebView() : null;
                if (webView == null) {
                    moveTaskToBack(true);
                    return;
                }
                webView.evaluateJavascript(
                    "(function(){try{return !!(window.__duskward && window.__duskward.handleBack && window.__duskward.handleBack());}catch(e){return false;}})()",
                    value -> {
                        if (!"true".equals(value) && !isFinishing()) moveTaskToBack(true);
                    }
                );
            }
        });
    }
}
