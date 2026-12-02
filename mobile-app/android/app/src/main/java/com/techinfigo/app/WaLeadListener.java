package com.techinfigo.app;

import android.app.Notification;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;

/**
 * Reads WhatsApp message notifications and, when the message carries a known
 * "where the lead came from" marker (e.g. the pre-filled text from a Google
 * Business WhatsApp link), posts it straight into this client's CRM, tagged
 * with the right source. No typing, no tap. Needs Notification access (granted
 * once by the user in Settings).
 *
 * The client's lead-webhook token is stored by MainActivity (LeadBridge) when
 * the portal loads, so this service can post even while the app is in the
 * background.
 */
public class WaLeadListener extends NotificationListenerService {
    private static final String BASE = "https://www.techinfigo.com";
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
            // Skip the grouped "N messages from M chats" summary; the per-chat ones still arrive.
            if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

            Bundle ex = n.extras;
            if (ex == null) return;
            CharSequence titleCs = ex.getCharSequence(Notification.EXTRA_TITLE);
            CharSequence textCs = ex.getCharSequence(Notification.EXTRA_TEXT);
            if (titleCs == null || textCs == null) return;
            String title = titleCs.toString().trim();
            String text = textCs.toString().trim();
            if (title.isEmpty() || text.isEmpty()) return;

            final String source = detectSource(text);
            if (source == null) return; // not a tagged lead — ignore normal chats

            // De-duplicate: WhatsApp re-posts the same notification several times.
            String sig = title + "|" + text;
            long now = System.currentTimeMillis();
            if (sig.equals(lastSig) && (now - lastTime) < 10 * 60 * 1000) return;
            lastSig = sig;
            lastTime = now;

            SharedPreferences sp = getSharedPreferences("tig", MODE_PRIVATE);
            final String token = sp.getString("webhookToken", "");
            if (token == null || token.isEmpty()) return; // portal not opened yet

            // New/unsaved number shows the number as the title; a saved contact shows the name.
            String digits = title.replaceAll("[^0-9]", "");
            final String phone = digits.length() >= 8 ? digits : "";
            final String name = digits.length() >= 8 ? "" : title;
            final String msg = text;

            new Thread(new Runnable() {
                @Override public void run() { post(token, name, phone, source, msg); }
            }).start();
        } catch (Throwable t) {
            // never crash on a notification
        }
    }

    /** Which source a message belongs to, by the marker text. null = ordinary chat. */
    private String detectSource(String text) {
        String t = text.toLowerCase();
        if (t.contains("google se mila") || t.contains("google pe mila")
                || t.contains("google se aaya") || t.contains("found you on google")
                || t.contains("via google")) {
            return "Google";
        }
        // Future: Instagram / Facebook / other markers can be added here.
        return null;
    }

    private void post(String token, String name, String phone, String source, String message) {
        HttpURLConnection c = null;
        try {
            URL url = new URL(BASE + "/api/hooks/in/" + token);
            c = (HttpURLConnection) url.openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
            StringBuilder b = new StringBuilder();
            b.append("source=").append(enc(source));
            if (!name.isEmpty()) b.append("&name=").append(enc(name));
            if (!phone.isEmpty()) b.append("&phone=").append(enc(phone));
            b.append("&message=").append(enc(message));
            byte[] body = b.toString().getBytes("UTF-8");
            OutputStream os = c.getOutputStream();
            os.write(body);
            os.close();
            c.getResponseCode();
        } catch (Throwable t) {
            // ignore network errors; next lead will try again
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static String enc(String s) {
        try {
            return URLEncoder.encode(s == null ? "" : s, "UTF-8");
        } catch (Exception e) {
            return "";
        }
    }
}
