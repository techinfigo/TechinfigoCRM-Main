package com.techinfigo.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.CallLog;
import android.provider.ContactsContract;
import android.telephony.TelephonyManager;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

/**
 * Notices when a phone call finishes. If the number is NOT already saved in the
 * phone's contacts, it shows a notification prompting the user to save that
 * caller as a lead in Techinfigo. (Saving into the portal comes in the next step.)
 */
public class CallReceiver extends BroadcastReceiver {

    private static final String CHANNEL_ID = "techinfigo_leads";
    // Tracks whether a call was actually ringing / connected before it went idle.
    private static boolean sawActiveCall = false;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !TelephonyManager.ACTION_PHONE_STATE_CHANGED.equals(intent.getAction())) return;
        String state = intent.getStringExtra(TelephonyManager.EXTRA_STATE);
        if (state == null) return;

        if (TelephonyManager.EXTRA_STATE_RINGING.equals(state)
                || TelephonyManager.EXTRA_STATE_OFFHOOK.equals(state)) {
            sawActiveCall = true;
        } else if (TelephonyManager.EXTRA_STATE_IDLE.equals(state)) {
            if (sawActiveCall) {
                sawActiveCall = false;
                final Context appCtx = context.getApplicationContext();
                // The call log takes a moment to write the finished call; wait briefly.
                new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
                    @Override public void run() { handleEndedCall(appCtx); }
                }, 1500);
            }
        }
    }

    private void handleEndedCall(Context ctx) {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) return;

        String number = null;
        int type = 0;
        Cursor c = ctx.getContentResolver().query(
                CallLog.Calls.CONTENT_URI,
                new String[]{CallLog.Calls.NUMBER, CallLog.Calls.TYPE, CallLog.Calls.DATE},
                null, null, CallLog.Calls.DATE + " DESC");
        if (c != null) {
            if (c.moveToFirst()) {
                number = c.getString(0);
                type = c.getInt(1);
            }
            c.close();
        }
        if (number == null || number.trim().isEmpty()) return;

        // Skip numbers already saved in the phone's contacts.
        if (isInContacts(ctx, number)) return;

        // A missed call from an unknown number is a lead you'd otherwise lose —
        // capture it automatically (LeadApi fires its own "new lead" alert).
        if (type == CallLog.Calls.MISSED_TYPE) {
            LeadApi.postLead(ctx, "", number, "Missed Call", "");
            return;
        }

        // Answered/outgoing call: let the user decide — prompt to save.
        showLeadNotification(ctx, number, type);
    }

    private boolean isInContacts(Context ctx, String number) {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return false;
        Uri uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number));
        Cursor c = ctx.getContentResolver().query(uri, new String[]{ContactsContract.PhoneLookup._ID}, null, null, null);
        boolean found = c != null && c.getCount() > 0;
        if (c != null) c.close();
        return found;
    }

    private void showLeadNotification(Context ctx, String number, int type) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "New call leads", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Prompts to save a new caller as a lead");
            nm.createNotificationChannel(ch);
        }

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        open.putExtra("newcall_number", number);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) piFlags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, piFlags);

        String kind = type == CallLog.Calls.MISSED_TYPE ? "Missed call" :
                (type == CallLog.Calls.INCOMING_TYPE ? "Incoming call" : "Call");

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.sym_action_call)
                .setContentTitle("New lead? " + number)
                .setContentText(kind + " • tap to save in Techinfigo")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pi);

        nm.notify((int) (System.currentTimeMillis() & 0x0fffffff), b.build());
    }
}
