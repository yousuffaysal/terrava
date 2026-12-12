/**
 * ai-transcribe: speech to text for the assistant's voice mode, with Groq Whisper.
 *
 * POST multipart/form-data: `file` (a short recording, at most 4 MB) and `lang`
 * ('bn' | 'en'). Requires a signed-in caller and a daily 'voice' quota slot.
 * Returns { text }. The recording is passed straight through and never stored or logged.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';

const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const MAX_BYTES = 4 * 1024 * 1024;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Spelling hints so Bangla place names come out right.
const HINT = {
  bn: 'বাংলাদেশ ভ্রমণ: সাজেক, কক্সবাজার, বান্দরবান, সিলেট, সুন্দরবন, রাঙামাটি, সেন্টমার্টিন, শ্রীমঙ্গল, আবহাওয়া, কোথায় যাব?',
  en: "Travel in Bangladesh: Sajek, Cox's Bazar, Bandarban, Sylhet, Sundarbans, Rangamati, Saint Martin, Sreemangal.",
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json(401, { error: 'sign_in_required' });
  const key = Deno.env.get('TERRAVA_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY');
  const groqKey = Deno.env.get('GROQ_API_KEY');
  if (!key || !groqKey) return json(500, { error: 'not_configured' });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, key, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData } = await sb.auth.getUser(auth.slice(7));
  if (!userData?.user) return json(401, { error: 'sign_in_required' });

  let file: File;
  let lang: 'bn' | 'en';
  try {
    const form = await req.formData();
    const f = form.get('file');
    if (!(f instanceof File) || f.size < 800 || f.size > MAX_BYTES) throw new Error('bad file');
    file = f;
    lang = form.get('lang') === 'en' ? 'en' : 'bn';
  } catch {
    return json(400, { error: 'invalid_input' });
  }

  const { data: allowed, error: quotaErr } = await sb.rpc('claim_ai_quota', { p_kind: 'voice' });
  if (quotaErr) return json(500, { error: 'quota_check_failed' });
  if (!allowed) return json(429, { error: 'quota_exceeded' });

  for (const model of ['whisper-large-v3', 'whisper-large-v3-turbo']) {
    const body = new FormData();
    body.append('file', file, file.name || 'voice.m4a');
    body.append('model', model);
    body.append('language', lang);
    body.append('prompt', HINT[lang]);
    body.append('response_format', 'json');
    body.append('temperature', '0');
    try {
      const res = await fetch(GROQ_URL, { method: 'POST', headers: { Authorization: `Bearer ${groqKey}` }, body, signal: AbortSignal.timeout(25_000) });
      if (!res.ok) {
        console.error('whisper', model, res.status);
        continue;
      }
      const text = String((await res.json())?.text ?? '').trim().slice(0, 1000);
      return json(200, { text });
    } catch (e) {
      console.error('whisper failed', model, (e as Error).name);
    }
  }
  return json(502, { error: 'ai_unavailable' });
});
