package com.duskward.studio;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Reopens Duskward Studio after the Android package manager replaces the app with an update. */
public class UpdateRestartReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction())) return;
        try {
            Intent launch = new Intent(context, MainActivity.class);
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            context.startActivity(launch);
        } catch (Exception ignored) {
            // If the system blocks the restart, the user can open the app from the launcher.
        }
    }
}
