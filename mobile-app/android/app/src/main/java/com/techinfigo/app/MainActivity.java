package com.techinfigo.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean wasStopped = false;

    @Override
    protected void onStop() {
        super.onStop();
        wasStopped = true;
    }

    @Override
    protected void onStart() {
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
