import React, { useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { Button } from '../../common/Button';
import { sendTestEmail } from '../../../services/portal';

/**
 * Step 8 setup check: send a test email to confirm the email service (Resend) is
 * connected. Once this works, OTP codes and "forgot password" emails will work.
 */
export const EmailSetupCard: React.FC = () => {
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const send = async () => {
    setBusy(true); setMsg(null);
    try {
      await sendTestEmail(to.trim());
      setMsg({ ok: true, text: '✅ Sent! Check that inbox (and spam). If it arrived, email is working.' });
    } catch (e) {
      setMsg({ ok: false, text: '❌ ' + (e instanceof Error ? e.message : 'Could not send. Is the email key added in Vercel?') });
    }
    setBusy(false);
  };

  return (
    <SettingsSectionCard
      title="Email setup check (Step 8)"
      description="After you add your Resend API key in Vercel, send yourself a test email here. If it arrives, OTP login and password-reset emails will work."
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="your@email.com"
          className="flex-1 min-w-[200px] h-10 px-3 rounded-lg border border-border-base dark:border-slate-600 bg-white dark:bg-slate-800 text-sm"
        />
        <Button onClick={() => void send()} disabled={busy || !to.trim()}>{busy ? 'Sending…' : 'Send test email'}</Button>
      </div>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? 'text-green-600' : 'text-red-600'}`}>{msg.text}</p>}
    </SettingsSectionCard>
  );
};
