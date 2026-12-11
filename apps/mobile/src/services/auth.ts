/**
 * Authentication (ADR-001): email now, Google + phone OTP later.
 * Email sign-in sends a link (Supabase free tier's default template) that opens
 * terrava://auth-callback?code=…; the 6-digit code path works once custom SMTP
 * templates are enabled.
 */
import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { create } from 'zustand';

import { queryClient } from '@/lib/queryClient';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { setSentryUser } from '@/lib/sentry';

type SessionState = { session: Session | null; ready: boolean };
export const useSessionStore = create<SessionState>(() => ({ session: null, ready: !supabaseConfigured }));

/** Mount once at the root: keeps the store in sync with Supabase. */
export function useAuthListener() {
  useEffect(() => {
    if (!supabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => {
      useSessionStore.setState({ session: data.session, ready: true });
      setSentryUser(data.session?.user.id ?? null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      useSessionStore.setState({ session, ready: true });
      setSentryUser(session?.user.id ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
}

export const useSession = () => useSessionStore((s) => s.session);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isValidEmail = (email: string) => EMAIL_RE.test(email.trim());

export async function sendEmailSignIn(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: Linking.createURL('auth-callback'), shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function verifyEmailCode(email: string, code: string) {
  const args = { email: email.trim().toLowerCase(), token: code.trim() };
  const { error } = await supabase.auth.verifyOtp({ ...args, type: 'email' });
  if (!error) return;
  // A first-time address gets a sign-up confirmation code instead.
  const second = await supabase.auth.verifyOtp({ ...args, type: 'signup' });
  if (second.error) throw error;
}

export async function completeEmailLink(code: string) {
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
}

/**
 * Finish sign-in from whatever the email link brought back: a PKCE `code`, an
 * implicit-flow `#access_token`, or a `token_hash` (custom email templates).
 */
export async function completeFromUrl(url: string) {
  const q = new URLSearchParams([url.split('?')[1]?.split('#')[0], url.split('#')[1]].filter(Boolean).join('&'));
  const desc = q.get('error_description');
  if (desc) throw new Error(desc);
  const code = q.get('code');
  if (code) return completeEmailLink(code);
  const access = q.get('access_token');
  const refresh = q.get('refresh_token');
  if (access && refresh) {
    const { error } = await supabase.auth.setSession({ access_token: access, refresh_token: refresh });
    if (error) throw error;
    return;
  }
  const hash = q.get('token_hash');
  const type = q.get('type');
  if (hash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: hash, type: (type === 'signup' ? 'signup' : type === 'magiclink' ? 'magiclink' : 'email') as 'email' });
    if (error) throw error;
    return;
  }
  throw new Error('invalid link');
}

export async function signOut() {
  const uid = (await supabase.auth.getSession()).data.session?.user.id;
  // Loaded lazily: groups.ts imports this file.
  if (uid) await import('./groups').then((g) => g.stopAllSharing(uid)).catch(() => {});
  await supabase.auth.signOut();
  // Trip, group and chat caches are not keyed by user: drop them so the next account starts clean.
  queryClient.clear();
}

/** Map Supabase auth errors to a Bangla message (translated by t()). */
export function authErrorMessage(err: unknown): string {
  const status = (err as { status?: number })?.status;
  const msg = String((err as { message?: string })?.message ?? '').toLowerCase();
  if (status === 429 || msg.includes('rate limit')) return 'এই মুহূর্তে আর ইমেইল পাঠানো যাচ্ছে না, ঘণ্টায় সীমা আছে। আগে পাঠানো ইমেইলের লিংক এখনো কাজ করবে, ইনবক্স ও স্প্যাম দেখুন।';
  if (msg.includes('expired') || msg.includes('invalid')) return 'কোড বা লিংকের মেয়াদ শেষ অথবা ভুল। আবার পাঠান।';
  if (msg.includes('network') || msg.includes('fetch')) return 'ইন্টারনেট সংযোগ নেই।';
  return 'কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।';
}
