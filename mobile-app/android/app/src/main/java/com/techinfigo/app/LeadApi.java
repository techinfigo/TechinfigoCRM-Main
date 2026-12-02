package com.techinfigo.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;

/**
 * Posts a captured lead straight into the client's CRM (via the portal webhook)
 * and pops an instant "new lead" alert on the phone. Shared by the WhatsApp
 * listener and the call receiver so a captured lead is never lost, even when
 * the app is closed.
 */
public class LeadApi {
    private static final String BASE = "https://www.techinfigo.com";
    private static final String CHANNEL_ID = "techinfigo_leads";

    /** Read the client's lead-webhook token stored by the portal bridge. */
    public static String token(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences("tig", Context.MODE_PRIVATE);
        return sp.getString("webhookToken", "");
    }

    /** Post a lead on a background thread; alert on success. */
    public static void postLead(final Context ctx, final String name, final String phone,
                                final String source, final String message) {
        final String token = token(ctx);
        if (token == null || token.isEmpty()) return;      // portal not opened yet
        if ((phone == null || phone.isEmpty()) && (name == null || name.isEmpty())) return;
        final Context app = ctx.getApplicationContext();
        new Thread(new Runnable() {
            @Override public void run() {
                boolean ok = post(token, name, phone, source, message);
                if (ok) alert(app, source, phone != null && !phone.isEmpty() ? phone : name);
            }
        }).start();
    }

    private static boolean post(String token, String name, String phone, String source, String message) {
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
            if (name != null && !name.isEmpty()) b.append("&name=").append(enc(name));
            if (phone != null && !phone.isEmpty()) b.append("&phone=").append(enc(phone));
            if (message != null && !message.isEmpty()) b.append("&message=").append(enc(message));
            byte[] body = b.toString().getBytes("UTF-8");
            OutputStream os = c.getOutputStream();
            os.write(body);
            os.close();
            int code = c.getResponseCode();
            return code >= 200 && code < 300;
        } catch (Throwable t) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Instant local alert the moment a lead is captured. */
    private static void alert(Context ctx, String source, String who) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "New leads", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("Alerts when a new lead is captured");
                nm.createNotificationChannel(ch);
            }
            Intent open = new Intent(ctx, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) piFlags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, piFlags);

            String title = source != null && !source.isEmpty() ? ("New " + source + " lead 🎉") : "New lead 🎉";
            NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.ic_dialog_email)
                    .setContentTitle(title)
                    .setContentText((who != null ? who + " • " : "") + "saved in Techinfigo")
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setAutoCancel(true)
                    .setContentIntent(pi);
            nm.notify((int) (System.currentTimeMillis() & 0x0fffffff), b.build());
        } catch (Throwable t) { /* ignore */ }
    }

    private static String enc(String s) {
        try {
            return URLEncoder.encode(s == null ? "" : s, "UTF-8");
        } catch (Exception e) {
            return "";
        }
    }
}
