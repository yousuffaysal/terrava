/**
 * Point Supabase Auth at your own SMTP server (Gmail app password or Resend),
 * raise the email limit, and send sign-in emails that carry both the link and
 * the 6-digit code. Reads everything from .env.supabase (git-ignored):
 *
 *   SMTP_HOST=smtp.gmail.com
 *   SMTP_PORT=587
 *   SMTP_USER=you@gmail.com
 *   SMTP_PASS=<16-letter Gmail app password>
 *   SMTP_SENDER_NAME=TERRAVA            (optional)
 *
 *   node supabase/smtp.mjs
 */
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;
const load = (f) => Object.fromEntries(readFileSync(f, 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const env = { ...load(`${root}apps/mobile/.env`), ...load(`${root}.env.supabase`) };
for (const k of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS']) {
  if (!env[k]) {
    console.error(`Missing ${k} in .env.supabase`);
    process.exit(1);
  }
}
const ref = new URL(env.EXPO_PUBLIC_SUPABASE_URL).hostname.split('.')[0];

const body = (title, intro) => `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#141518">
<h2 style="margin:0 0 12px">${title}</h2>
<p style="font-size:16px;line-height:1.5">${intro}</p>
<p style="margin:24px 0"><a href="{{ .ConfirmationURL }}" style="background:#096759;color:#D9DF3E;padding:14px 22px;border-radius:14px;text-decoration:none;font-weight:bold;font-size:16px">Sign in · সাইন ইন করুন</a></p>
<p style="font-size:15px">অথবা অ্যাপে এই কোড লিখুন / or enter this code in the app:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:8px 0 20px">{{ .Token }}</p>
<p style="font-size:13px;color:#7A7D83">লিংকটি ফোনে TERRAVA যেখানে ইনস্টল আছে সেখানেই খুলুন। কোড ১৫ মিনিট কাজ করবে। আপনি না চাইলে এই ইমেইলটি উপেক্ষা করুন।<br>Open the link on the phone that has TERRAVA. The code works for 15 minutes. If you didn't ask for this, ignore this email.</p>
</div>`;

const patch = {
  smtp_host: env.SMTP_HOST,
  smtp_port: String(env.SMTP_PORT),
  smtp_user: env.SMTP_USER,
  smtp_pass: env.SMTP_PASS,
  smtp_admin_email: env.SMTP_ADMIN_EMAIL || env.SMTP_USER,
  smtp_sender_name: env.SMTP_SENDER_NAME || 'TERRAVA',
  smtp_max_frequency: 30, // seconds between emails to the same address
  rate_limit_email_sent: 30, // per hour, whole project
  mailer_subjects_magic_link: 'TERRAVA সাইন ইন কোড: {{ .Token }}',
  mailer_templates_magic_link_content: body('TERRAVA-তে সাইন ইন', 'নিচের বোতামে চাপুন, অথবা অ্যাপে কোডটি লিখুন।'),
  mailer_subjects_confirmation: 'TERRAVA-তে স্বাগতম · কোড: {{ .Token }}',
  mailer_templates_confirmation_content: body('TERRAVA-তে স্বাগতম', 'আপনার অ্যাকাউন্ট চালু করতে নিচের বোতামে চাপুন, অথবা অ্যাপে কোডটি লিখুন।'),
};

const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
  method: 'PATCH',
  headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(patch),
});
const text = await r.text();
if (!r.ok) {
  console.error('Supabase refused:', r.status, text.slice(0, 400));
  process.exit(1);
}
const c = JSON.parse(text);
console.log('SMTP set:', c.smtp_host, c.smtp_port, '· sender', c.smtp_admin_email, '· email limit', c.rate_limit_email_sent, '/hour');
