/**
 * Email sign-in (ADR-001). Step 1: email. Step 2: open the email on THIS phone
 * and tap its sign-in link; the app opens and signs in by itself
 * (auth-callback). A 6-digit code box is kept for emails that show a code.
 */
import { router } from 'expo-router';
import { ChevronLeft, Mail } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/Txt';
import { Button3D, IconButton } from '@/components/ui';
import { useT } from '@/i18n';
import { supabaseConfigured } from '@/lib/supabase';
import { authErrorMessage, isValidEmail, sendEmailSignIn, useSession, verifyEmailCode } from '@/services/auth';
import { uiFont } from '@/theme/fonts';
import { colors, radius, space } from '@/theme/tokens';

export default function SignIn() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'sent'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(true);

  async function openMail() {
    const gmail = Platform.OS === 'android' ? 'https://mail.google.com/mail/' : 'googlegmail://';
    try {
      await Linking.openURL(gmail);
    } catch {
      await Linking.openURL(Platform.OS === 'ios' ? 'message://' : 'mailto:').catch(() => {});
    }
  }

  // Signed in (code verified here, or link opened): leave this screen.
  useEffect(() => {
    if (session) router.back();
  }, [session]);

  async function send() {
    if (!isValidEmail(email)) return setError('সঠিক ইমেইল লিখুন');
    setBusy(true);
    setError(null);
    try {
      await sendEmailSignIn(email);
      setStep('sent');
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify(value = code) {
    if (!/^\d{6}$/.test(value.trim())) return setError('৬ অঙ্কের কোড লিখুন');
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await verifyEmailCode(email, value);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const input = {
    height: 60,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.ink,
    backgroundColor: colors.white,
    paddingHorizontal: 18,
    fontSize: 18,
    fontFamily: uiFont(lang, 600),
    color: colors.ink,
  } as const;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16,
          paddingHorizontal: space.screenX,
          gap: 24,
        }}
      >
        <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => router.back()} />

        <View style={{ gap: 6 }}>
          <Txt size={32} weight={800}>
            {t(step === 'email' ? 'সাইন ইন করুন' : 'ইমেইল দেখুন')}
          </Txt>
          <Txt size={16} color={colors.text2}>
            {step === 'email'
              ? t('ট্রিপ, সেভ করা জায়গা আর গ্রুপ সব ডিভাইসে থাকবে। পাসওয়ার্ড লাগবে না।')
              : lang === 'bn'
                ? `${email} ঠিকানায় একটি ৬ অঙ্কের কোড আর সাইন-ইন লিংক গেছে। নিচে কোডটি লিখুন, অথবা এই ফোনে ইমেলের লিংকে চাপুন।`
                : `We sent a 6-digit code and a sign-in link to ${email}. Enter the code below, or tap the link in the email on this phone.`}
          </Txt>
        </View>

        {!supabaseConfigured ? (
          <Txt size={14} color={colors.red}>
            {t('সার্ভার সংযোগ সেট করা নেই (apps/mobile/.env)।')}
          </Txt>
        ) : null}

        {step === 'email' ? (
          <TextInput
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setError(null);
            }}
            placeholder="you@example.com"
            placeholderTextColor={colors.text4}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={send}
            style={input}
            accessibilityLabel={t('ইমেইল')}
          />
        ) : (
          <View style={{ gap: 12 }}>
            <Button3D label={t('Gmail / ইমেল খুলুন')} icon={Mail} tone="teal" onPress={openMail} />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                backgroundColor: colors.limeTint,
                borderRadius: radius.lg,
                padding: 16,
              }}
            >
              <Txt size={14.5} color={colors.text2} style={{ flex: 1 }}>
                {t('কোডটি ইমেলের বিষয় লাইনেও আছে। লিংক শুধু এই ফোনে কাজ করবে। ইমেল না পেলে স্প্যাম ফোল্ডার দেখুন।')}
              </Txt>
            </View>
            {showCode ? (
              <TextInput
                value={code}
                onChangeText={(v) => {
                  const next = v.replace(/\D/g, '').slice(0, 6);
                  setCode(next);
                  setError(null);
                  // The number pad has no Done key: the 6th digit verifies by itself.
                  if (next.length === 6) verify(next);
                }}
                placeholder="123456"
                placeholderTextColor={colors.text4}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                style={[input, { letterSpacing: 8, fontSize: 24 }]}
                accessibilityLabel={t('কোড')}
              />
            ) : (
              <Pressable onPress={() => setShowCode(true)} accessibilityRole="button" style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
                <Txt size={15} weight={600} color={colors.teal}>
                  {t('ইমেলে ৬ অঙ্কের কোড আছে? এখানে লিখুন')}
                </Txt>
              </Pressable>
            )}
          </View>
        )}

        {error ? (
          <Txt size={14} weight={600} color={colors.red} accessibilityLiveRegion="polite">
            {t(error)}
          </Txt>
        ) : null}

        {step === 'email' || showCode ? (
          <Pressable
            onPress={() => (step === 'email' ? send() : verify())}
            disabled={busy || !supabaseConfigured || (step === 'sent' && code.length < 6)}
            accessibilityRole="button"
            style={({ pressed }) => ({
              height: 62,
              borderRadius: 24,
              backgroundColor: colors.ink,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: busy || (step === 'sent' && code.length < 6) ? 0.5 : 1,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            {busy ? (
              <ActivityIndicator color={colors.lime} />
            ) : (
              <Txt size={18} weight={800} color={colors.white}>
                {t(step === 'email' ? 'লিংক পাঠান' : 'কোড যাচাই করুন')}
              </Txt>
            )}
          </Pressable>
        ) : null}

        {step === 'sent' ? (
          <Pressable
            onPress={() => {
              setStep('email');
              setCode('');
            }}
            accessibilityRole="button"
            style={{ alignSelf: 'center', padding: 8 }}
          >
            <Txt size={15} weight={600} color={colors.teal}>
              {t('অন্য ইমেইল দিন বা আবার পাঠান')}
            </Txt>
          </Pressable>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
