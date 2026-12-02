package com.techinfigo.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final String PORTAL_URL = "https://www.techinfigo.com/portal";
    private boolean wasStopped = false;
    private String pendingCallNumber = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestCallPermissions();
        // Let the portal web page hand us this client's lead-webhook token.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new LeadBridge(), "AndroidLead");
        }
        if (getIntent() != null) pendingCallNumber = getIntent().getStringExtra("newcall_number");
    }

    /** Bridge the portal uses to store the lead-webhook token and open settings. */
    public class LeadBridge {
        @JavascriptInterface
        public void setToken(String token) {
            if (token == null || token.trim().isEmpty()) return;
            getSharedPreferences("tig", Context.MODE_PRIVATE)
                .edit().putString("webhookToken", token.trim()).apply();
        }

        @JavascriptInterface
        public void openNotificationAccess() {
            try {
                startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
            } catch (Throwable t) { /* ignore */ }
        }

        @JavascriptInterface
        public boolean captureEnabled() {
            return isNotifAccessGranted();
        }
    }

    /** Is "Notification access" granted to our listener? */
    private boolean isNotifAccessGranted() {
        try {
            String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
            return flat != null && flat.contains(getPackageName());
        } catch (Throwable t) {
            return false;
        }
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null && intent.hasExtra("newcall_number")) {
            pendingCallNumber = intent.getStringExtra("newcall_number");
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        // Reload for freshness only when NOT handling a tapped call notification.
        if (pendingCallNumber == null && wasStopped && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().reload();
        }
        wasStopped = false;
    }

    @Override
    public void onResume() {
        super.onResume();
        if (pendingCallNumber != null) loadNewCall();
        maybePromptNotificationAccess();
    }

    // Ask once to turn on Notification access (needed to auto-capture WhatsApp leads).
    private void maybePromptNotificationAccess() {
        try {
            SharedPreferences sp = getSharedPreferences("tig", Context.MODE_PRIVATE);
            if (isNotifAccessGranted()) return;
            if (sp.getBoolean("notifAsked", false)) return; // only nudge once
            sp.edit().putBoolean("notifAsked", true).apply();
            startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
        } catch (Throwable t) { /* ignore */ }
    }

    @Override
    public void onStop() {
        super.onStop();
        wasStopped = true;
    }

    // Open the portal's Add-Lead form pre-filled with the caller's number.
    private void loadNewCall() {
        final String num = pendingCallNumber;
        pendingCallNumber = null;
        if (num == null || getBridge() == null || getBridge().getWebView() == null) return;
        final String url = PORTAL_URL + "?newcall=" + Uri.encode(num);
        getBridge().getWebView().post(new Runnable() {
            @Override public void run() { getBridge().getWebView().loadUrl(url); }
        });
    }

    // Ask for the permissions call-capture needs: phone state, call log, contacts, notifications.
    private void requestCallPermissions() {
        List<String> need = new ArrayList<>();
        String[] perms = {
            Manifest.permission.READ_PHONE_STATE,
            Manifest.permission.READ_CALL_LOG,
            Manifest.permission.READ_CONTACTS
        };
        for (String p : perms) {
            if (ContextCompat.checkSelfPermission(this, p) != PackageManager.PERMISSION_GRANTED) need.add(p);
        }
        if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            need.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (!need.isEmpty()) {
            ActivityCompat.requestPermissions(this, need.toArray(new String[0]), 101);
        }
    }
}
