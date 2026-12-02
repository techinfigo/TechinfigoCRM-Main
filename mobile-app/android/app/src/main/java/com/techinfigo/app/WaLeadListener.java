package com.techinfigo.app;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/**
 * Reads WhatsApp message notifications and, when the message carries a known
 * "where the lead came from" marker (the pre-filled text from a Google / social
 * / website WhatsApp link), posts it straight into this client's CRM, tagged
 * with the right source — no typing, no tap, even when the app is in the
 * background. Needs Notification access (granted once by the user in Settings).
 */
public class WaLeadListener extends NotificationListenerService {
    private static String lastSig = "";
    private static long lastTime = 0;

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (sbn == null) return;
            String pkg = sbn.getPackageName();
            if (pkg == null) return;
            if (!pkg.equals("com.whatsapp") && !pkg.equals("com.whatsapp.w4b")) return;

            Notification n = sbn.getNotification();
            if (n == null) return;
            // Skip the grouped "N messages from M chats" summary; per-chat ones still arrive.
            if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

            Bundle ex = n.extras;
            if (ex == null) return;
            CharSequence titleCs = ex.getCharSequence(Notification.EXTRA_TITLE);
            CharSequence textCs = ex.getCharSequence(Notification.EXTRA_TEXT);
            if (titleCs == null || textCs == null) return;
            String title = titleCs.toString().trim();
            String text = textCs.toString().trim();
            if (title.isEmpty() || text.isEmpty()) return;

            String source = detectSource(text);
            if (source == null) return; // ordinary chat — ignore

            // De-duplicate: WhatsApp re-posts the same notification several times.
            String sig = title + "|" + text;
            long now = System.currentTimeMillis();
            if (sig.equals(lastSig) && (now - lastTime) < 10 * 60 * 1000) return;
            lastSig = sig;
            lastTime = now;

            // New/unsaved number shows the number as the title; a saved contact shows the name.
            String digits = title.replaceAll("[^0-9]", "");
            String phone = digits.length() >= 8 ? digits : "";
            String name = digits.length() >= 8 ? "" : title;

            LeadApi.postLead(this, name, phone, source, text);
        } catch (Throwable t) {
            // never crash on a notification
        }
    }

    /** Which source a message belongs to, by the marker text. null = ordinary chat. */
    private String detectSource(String text) {
        String t = text.toLowerCase();
        if (has(t, "google se mila", "google pe mila", "google se aaya", "found you on google", "via google")) return "Google";
        if (has(t, "instagram se", "insta se", "insta pe", "instagram pe", "found you on instagram", "via instagram")) return "Instagram";
        if (has(t, "facebook se", "fb se", "fb pe", "found you on facebook", "via facebook")) return "Facebook";
        if (has(t, "website se", "aapki website", "your website", "from your website", "via website")) return "Website";
        if (has(t, "ad pe dekha", "ad dekha", "aapka ad", "saw your ad", "your ad")) return "Ad";
        return null;
    }

    private boolean has(String t, String... markers) {
        for (String m : markers) if (t.contains(m)) return true;
        return false;
    }
}
