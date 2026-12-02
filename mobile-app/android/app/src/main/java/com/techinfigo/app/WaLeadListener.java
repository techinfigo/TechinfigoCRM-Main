package com.techinfigo.app;

import android.app.Notification;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/**
 * Captures WhatsApp enquiries automatically. Every first message from an
 * UNKNOWN number (not a saved contact) becomes a lead — tagged with its exact
 * source when the message carries a marker (Google / Instagram / Facebook /
 * Website / Ad), otherwise tagged "WhatsApp". Saved contacts are ignored so
 * personal chats never become leads. De-duplicated per sender for 24h so one
 * conversation makes one lead. Works in the background; needs Notification
 * access (granted once by the user in Settings).
 */
public class WaLeadListener extends NotificationListenerService {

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

            // Ignore WhatsApp's own system / call / counter notifications.
            String tl = title.toLowerCase();
            if (tl.equals("whatsapp") || tl.contains("missed call") || tl.contains("incoming call")
                    || tl.contains("ongoing call") || tl.contains("video call") || tl.contains("voice call")) return;
            if (text.matches("(?i)\\d+ new messages?")) return;

            // Who sent it: an unsaved number shows as digits; a non-contact pushname shows as "~Name".
            String digits = title.replaceAll("[^0-9]", "");
            boolean unknownNumber = digits.length() >= 8;
            boolean tilde = title.startsWith("~");
            boolean unknown = unknownNumber || tilde;

            // Source: a known marker wins; otherwise an unknown sender is a plain WhatsApp lead.
            String source = detectSource(text);
            if (source == null) {
                if (!unknown) return;   // saved contact, no marker — not a lead
                source = "WhatsApp";
            }

            String id = unknownNumber ? digits : title;
            // De-duplicate per sender for 24h (survives app restarts).
            SharedPreferences seen = getSharedPreferences("tigseen", MODE_PRIVATE);
            long now = System.currentTimeMillis();
            long last = seen.getLong(id, 0);
            if (last > 0 && now - last < 24L * 60 * 60 * 1000) return;
            seen.edit().putLong(id, now).apply();

            String phone = unknownNumber ? digits : "";
            String name = unknownNumber ? "" : (tilde ? title.substring(1).trim() : title);
            LeadApi.postLead(this, name, phone, source, text);
        } catch (Throwable t) {
            // never crash on a notification
        }
    }

    /** Which source a message belongs to, by the marker text. null = no marker. */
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
