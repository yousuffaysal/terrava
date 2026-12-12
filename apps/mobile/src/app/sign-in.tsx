/**
 * Sign in / create account (ADR-001), passwordless. Step 1: choose sign in or
 * new account (name + email). Step 2: type the 6-digit code from the email (the
 * 6th digit verifies by itself) or tap the email's link on this phone
 * (auth-callback). New accounts get their name saved to profiles.display_name.
 *
 * Motion: animated route hero (AuthHero), sliding mode pill, staggered
 * entrance, step slide, popping code cells with shake on error and a lime
 * check burst on success.
 */
import { useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Check, ChevronLeft, Mail, RotateCcw, Sparkles, User } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentProps, type ComponentType, type ReactNode } from 'react';
import { ActivityIndicator, Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthHero } from '@/components/auth/AuthHero';
import { ModeSwitch, type AuthMode } from '@/components/auth/ModeSwitch';
import { EASE, useReduceMotion } from '@/components/auth/motion';
import { OtpCells } from '@/components/auth/OtpCells';
import { Rise } from '@/components/auth/Rise';
import { Pulse } from '@/components/motion';
import { Txt } from '@/components/Txt';
import { Button3D, IconButton } from '@/components/ui';
import { useT } from '@/i18n';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { authErrorMessage, isValidEmail, sendEmailSignIn, useSession, verifyEmailCode } from '@/services/auth';
import { uiFont } from '@/theme/fonts';
import { colors, radius, space, themed } from '@/theme/tokens';

const RESEND_AFTER = 30;

export default function SignIn() {
  const { t, lang, n } = useT();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const qc = useQueryClient();
  const reduce = useReduceMotion();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'sent'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [success, setSuccess] = useState(false);
  const [left, setLeft] = useState(0);

  // Latest name/mode for the session effect without re-running it.
  const latest = useRef({ mode, name });
  useEffect(() => {
    latest.current = { mode, name };
  }, [mode, name]);
  const verifying = useRef(false);
  const leaving = useRef(false);

  async function saveName(uid: string) {
    const { mode: m, name: nm } = latest.current;
    if (m !== 'create' || !nm.trim()) return;
    await supabase
      .from('profiles')
      .update({ display_name: nm.trim().slice(0, 60) })
      .eq('id', uid);
    await qc.invalidateQueries({ queryKey: ['profile'] });
  }

  // Signed in by the email link (or already signed in): save the name, leave.
  useEffect(() => {
    if (!session || verifying.current || leaving.current) return;
    leaving.current = true;
    void (async () => {
      await saveName(session.user.id).catch(() => {});
      router.back();
    })();
    // saveName only reads refs and the query client.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Resend countdown.
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  async function requestCode() {
    if (mode === 'create') {
      const { error: e } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: Linking.createURL('auth-callback'),
          shouldCreateUser: true,
          data: { full_name: name.trim().slice(0, 60) },
        },
      });
      if (e) throw e;
    } else {
      await sendEmailSignIn(email);
    }
  }

  async function send() {
    if (mode === 'create' && !name.trim()) return setError('আপনার নাম লিখুন');
    if (!isValidEmail(email)) return setError('সঠিক ইমেইল লিখুন');
    setBusy(true);
    setError(null);
    try {
      await requestCode();
      setCode('');
      setStep('sent');
      setLeft(RESEND_AFTER);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (left > 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      await requestCode();
      setCode('');
      setLeft(RESEND_AFTER);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify(value = code) {
    if (!/^\d{6}$/.test(value.trim())) return setError('৬ অঙ্কের কোড লিখুন');
    if (busy || success) return;
    setBusy(true);
    setError(null);
    verifying.current = true;
    try {
      await verifyEmailCode(email, value);
      leaving.current = true;
      const { data } = await supabase.auth.getSession();
      if (data.session) await saveName(data.session.user.id).catch(() => {});
      setSuccess(true);
      setTimeout(() => router.back(), reduce ? 200 : 1100);
    } catch (e) {
      verifying.current = false;
      setError(authErrorMessage(e));
      setShake((s) => s + 1);
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  async function openMail() {
    const gmail = Platform.OS === 'android' ? 'https://mail.google.com/mail/' : 'googlegmail://';
    try {
      await Linking.openURL(gmail);
    } catch {
      await Linking.openURL(Platform.OS === 'ios' ? 'message://' : 'mailto:').catch(() => {});
    }
  }

  const heroH = insets.top + 250;
  const creating = mode === 'create';
  const title = step === 'sent' ? (success ? t('স্বাগতম!') : t('ইমেইল দেখুন')) : creating ? t('নতুন অ্যাকাউন্ট খুলুন') : t('আবার স্বাগতম');
  const sub =
    step === 'sent'
      ? lang === 'bn'
        ? `${email.trim()} ঠিকানায় ৬ অঙ্কের কোড গেছে। নিচে লিখুন, অথবা এই ফোনে ইমেলের লিংকে চাপুন।`
        : `We sent a 6-digit code to ${email.trim()}. Type it below, or tap the link in the email on this phone.`
      : creating
        ? t('নাম আর ইমেইল দিন। পাসওয়ার্ড লাগবে না, ইমেইলে কোড যাবে।')
        : t('ইমেইল দিন, আমরা একটি কোড পাঠাব। পাসওয়ার্ড লাগবে না।');

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}>
        <AuthHero height={heroH} top={insets.top + 64} sent={step === 'sent'} />

        <View style={{ paddingHorizontal: space.screenX, paddingTop: 24, gap: 18 }}>
          {/* key replays the entrance whenever the step or mode changes */}
          <Rise key={`${step}-${mode}-${success}`} style={{ gap: 6 }}>
            <Txt size={32} weight={800}>
              {title}
            </Txt>
            <Txt size={16} color={colors.text2}>
              {success ? t('সাইন ইন হয়েছে। আপনার ভ্রমণ এখন সব ডিভাইসে থাকবে।') : sub}
            </Txt>
          </Rise>

          {!supabaseConfigured ? (
            <Txt size={14} color={colors.red}>
              {t('সার্ভার সংযোগ সেট করা নেই (apps/mobile/.env)।')}
            </Txt>
          ) : null}

          {step === 'email' ? (
            <View key="email" style={{ gap: 14 }}>
              <Rise delay={80}>
                <ModeSwitch
                  mode={mode}
                  onChange={(m) => {
                    setMode(m);
                    setError(null);
                  }}
                  labels={[t('সাইন ইন'), t('নতুন অ্যাকাউন্ট')]}
                />
              </Rise>
              {creating ? (
                <Rise delay={140}>
                  <Field
                    icon={User}
                    value={name}
                    onChangeText={(v) => {
                      setName(v);
                      setError(null);
                    }}
                    placeholder={t('আপনার নাম')}
                    label={t('নাম')}
                    autoComplete="name"
                    textContentType="name"
                    autoCapitalize="words"
                    returnKeyType="next"
                    lang={lang}
                  />
                </Rise>
              ) : null}
              <Rise delay={creating ? 200 : 140}>
                <Field
                  icon={Mail}
                  value={email}
                  onChangeText={(v) => {
                    setEmail(v);
                    setError(null);
                  }}
                  placeholder="you@example.com"
                  label={t('ইমেইল')}
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  autoCapitalize="none"
                  returnKeyType="send"
                  onSubmitEditing={send}
                  lang={lang}
                />
              </Rise>
              {error ? <ErrorLine text={t(error)} /> : null}
              <Rise delay={creating ? 260 : 200}>
                <Button3D
                  label={creating ? t('অ্যাকাউন্ট খুলুন') : t('কোড পাঠান')}
                  icon={creating ? Sparkles : undefined}
                  tone="ink"
                  onPress={send}
                  disabled={busy || !supabaseConfigured}
                  busy={busy ? <ActivityIndicator color={colors.lime} /> : undefined}
                />
              </Rise>
              <Rise delay={creating ? 320 : 260}>
                <Txt size={13} color={colors.text3} align="center">
                  {creating ? t('আগে থেকেই অ্যাকাউন্ট থাকলে একই ইমেইলে সাইন ইন হয়ে যাবে।') : t('প্রথমবার? একই ইমেইলে নতুন অ্যাকাউন্ট তৈরি হয়ে যাবে।')}
                </Txt>
              </Rise>
            </View>
          ) : (
            <SlideIn key="sent">
              <View style={{ gap: 16 }}>
                <View>
                  <OtpCells
                    value={code}
                    onChange={(v) => {
                      setCode(v);
                      setError(null);
                      // The number pad has no Done key: the 6th digit verifies by itself.
                      if (v.length === 6) void verify(v);
                    }}
                    shake={shake}
                    success={success}
                    disabled={busy || success}
                    label={t('কোড')}
                  />
                  {success ? <SuccessBurst /> : null}
                </View>
                {error ? <ErrorLine text={t(error)} /> : null}

                {!success ? (
                  <>
                    <Button3D
                      label={t('কোড যাচাই করুন')}
                      tone="ink"
                      onPress={() => void verify()}
                      disabled={busy || code.length < 6}
                      busy={busy ? <ActivityIndicator color={colors.lime} /> : undefined}
                    />
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Button3D label={t('Gmail খুলুন')} icon={Mail} tone="teal" height={54} fontSize={16} onPress={openMail} style={{ flex: 1 }} />
                      <Button3D
                        label={left > 0 ? (lang === 'bn' ? `${n(left)} সে.` : `${left}s`) : t('আবার পাঠান')}
                        icon={RotateCcw}
                        tone="white"
                        height={54}
                        fontSize={16}
                        onPress={resend}
                        disabled={left > 0 || busy}
                        style={{ flex: 1 }}
                      />
                    </View>
                    <View style={{ backgroundColor: colors.limeTint, borderRadius: radius.lg, padding: 14 }}>
                      <Txt size={14} color={colors.text2}>
                        {t('কোডটি ইমেলের বিষয় লাইনেও আছে। লিংক শুধু এই ফোনে কাজ করবে। ইমেল না পেলে স্প্যাম ফোল্ডার দেখুন।')}
                      </Txt>
                    </View>
                    <Pressable
                      onPress={() => {
                        setStep('email');
                        setCode('');
                        setError(null);
                      }}
                      accessibilityRole="button"
                      style={{ alignSelf: 'center', padding: 8 }}
                    >
                      <Txt size={15} weight={700} color={colors.teal}>
                        {t('ইমেইল বদলান')}
                      </Txt>
                    </Pressable>
                  </>
                ) : null}
              </View>
            </SlideIn>
          )}
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', top: insets.top + 10, left: space.screenX }}>
        <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => (step === 'sent' && !success ? setStep('email') : router.back())} />
      </View>
    </KeyboardAvoidingView>
  );
}

type FieldProps = ComponentProps<typeof TextInput> & {
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  label: string;
  lang: 'bn' | 'en';
};

/** Raised input with a leading icon tile; the border turns teal while focused. */
function Field({ icon: Icon, label, lang, ...rest }: FieldProps) {
  const [focus, setFocus] = useState(false);
  return (
    <View
      style={{
        height: 64,
        borderRadius: radius.lg,
        borderWidth: 2,
        borderBottomWidth: 5,
        borderColor: focus ? colors.teal : colors.outline,
        backgroundColor: colors.surface,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 8,
        gap: 12,
      }}
    >
      <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: focus ? colors.lime : colors.limeTint, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={20} color={(focus ? colors.ink : colors.text)} strokeWidth={2.3} />
      </View>
      <TextInput
        {...rest}
        onFocus={(e) => {
          setFocus(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          rest.onBlur?.(e);
        }}
        placeholderTextColor={colors.text4}
        accessibilityLabel={label}
        style={{ flex: 1, height: '100%', fontSize: 18, fontFamily: uiFont(lang, 600), color: colors.text, paddingRight: 16 }}
      />
    </View>
  );
}

function ErrorLine({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: themed('#FBE1E2', '#3A1C20'), borderRadius: 16, padding: 12 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red, marginTop: 7 }} />
      <Txt size={14} weight={600} color={themed('#8E1F23', '#FF9EA1')} style={{ flex: 1 }} accessibilityLiveRegion="polite">
        {text}
      </Txt>
    </View>
  );
}

/** The code step slides in from the right. */
function SlideIn({ children }: { children: ReactNode }) {
  const [v] = useState(() => new Animated.Value(0));
  const reduce = useReduceMotion();
  useEffect(() => {
    if (reduce) return void v.setValue(1);
    Animated.timing(v, { toValue: 1, duration: 520, easing: EASE, useNativeDriver: true }).start();
  }, [v, reduce]);
  return <Animated.View style={{ opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }] }}>{children}</Animated.View>;
}

/** Lime check that springs out over the code cells, with rings. */
function SuccessBurst() {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(v, { toValue: 1, delay: 380, useNativeDriver: true, speed: 10, bounciness: 14 }).start();
  }, [v]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: -12, bottom: -12, alignItems: 'center', justifyContent: 'center' }}>
      <Pulse style={{ position: 'absolute', width: 92, height: 92, borderRadius: 46, backgroundColor: colors.lime }} />
      <Pulse index={1} style={{ position: 'absolute', width: 92, height: 92, borderRadius: 46, backgroundColor: colors.lime }} />
      <Animated.View
        style={{
          width: 84,
          height: 84,
          borderRadius: 42,
          backgroundColor: colors.ink,
          borderWidth: 5,
          borderColor: colors.lime,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: v,
          transform: [{ scale: v }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) }],
        }}
      >
        <Check size={42} color={colors.lime} strokeWidth={3.4} />
      </Animated.View>
    </View>
  );
}
