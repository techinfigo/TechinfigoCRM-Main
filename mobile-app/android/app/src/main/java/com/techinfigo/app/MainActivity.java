package com.techinfigo.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;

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
        if (getIntent() != null) pendingCallNumber = getIntent().getStringExtra("newcall_number");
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
