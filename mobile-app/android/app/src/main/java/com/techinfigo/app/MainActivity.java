package com.techinfigo.app;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private boolean wasStopped = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestCallPermissions();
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

    @Override
    public void onStop() {
        super.onStop();
        wasStopped = true;
    }

    @Override
    public void onStart() {
        super.onStart();
        // When the app returns from the background, reload the portal so the
        // client always sees the latest leads and the newest version of the
        // page (the portal is a live web page, not a frozen screen).
        if (wasStopped && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().reload();
        }
        wasStopped = false;
    }
}
