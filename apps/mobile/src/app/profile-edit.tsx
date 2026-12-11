/**
 * Edit profile: photo (gallery / camera / bundled avatar), name, @handle, bio,
 * home area, travel style, dream destination, card theme, and private safety
 * details (phone, blood group, birth date, medical note) that only the owner
 * sees. Everything saves to Supabase in one go.
 */
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { ChevronLeft, Lock } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { FadeInDown, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CameraIcon, CheckIcon, CloseIcon, ImageIcon, LocateIcon } from '@/components/icons';
import { Txt } from '@/components/Txt';
import { Avatar, IconButton, isPhoto, type AvatarId, type AvatarRef } from '@/components/ui';
import { useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { useDestinations } from '@/services/destinations';
import { refreshLocation, useLocationStore, useMyLocation } from '@/services/location';
import {
  BLOOD_GROUPS,
  ProfileError,
  THEMES,
  TRAVEL_STYLES,
  usePrivateDetails,
  useProfile,
  useSaveProfile,
  type PrivateDetails,
  type Profile,
  type ThemeKey,
  type TravelStyle,
} from '@/services/profile';
import { uiFont } from '@/theme/fonts';
import { colors, radius, space } from '@/theme/tokens';

const AVATAR_CHOICES: AvatarId[] = ['av-1', 'av-2', 'av-3', 'av-4', 'av-5', 'av-6', 'av-7', 'av-8', 'av-9'];

const ERRORS: Record<ProfileError['code'], string> = {
  'username-taken': 'এই ইউজারনেম আগেই কেউ নিয়েছেন',
  'username-format': 'ইউজারনেমে ৩–৩০টি ছোট হাতের ইংরেজি অক্ষর, সংখ্যা বা _ দিন',
  name: 'নাম লিখুন',
  upload: 'ছবি আপলোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।',
  save: 'কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।',
};

export default function ProfileEdit() {
  const session = useSession();
  const profile = useProfile();
  const priv = usePrivateDetails();

  useEffect(() => {
    if (!session) router.back();
  }, [session]);

  // The form starts from the saved rows, so it mounts only once both have loaded.
  if (!profile.data || !priv.data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.teal} />
      </View>
    );
  }
  return <Form p={profile.data} priv={priv.data} />;
}

function Form({ p, priv }: { p: Profile; priv: PrivateDetails }) {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const save = useSaveProfile();
  const loc = useMyLocation();
  const places = useDestinations().data?.items ?? [];

  const [name, setName] = useState(p.nameFromEmail ? '' : p.displayName);
  const [username, setUsername] = useState(p.username ?? '');
  const [bio, setBio] = useState(p.bio ?? '');
  const [home, setHome] = useState(p.homeArea ?? '');
  const [style, setStyle] = useState<TravelStyle | null>(p.travelStyle);
  const [dream, setDream] = useState(p.dreamDestination ?? '');
  const [theme, setTheme] = useState<ThemeKey>(p.theme);
  const [avatar, setAvatar] = useState<AvatarRef>(p.avatar);
  const [photo, setPhoto] = useState<{ uri: string; mime: string; base64?: string | null } | null>(null);
  const [phone, setPhone] = useState(priv.phone ?? '');
  const [blood, setBlood] = useState<string | null>(priv.bloodGroup);
  const [birth, setBirth] = useState(priv.birthDate ?? '');
  const [medical, setMedical] = useState(priv.medicalNote ?? '');
  const [showAvatars, setShowAvatars] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function pick(camera: boolean) {
    setError(null);
    try {
      // Square crop, small and compressed: an avatar never needs more than ~800px.
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, allowsEditing: true, aspect: [1, 1], base64: true };
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return setError(t('ক্যামেরার অনুমতি দেওয়া হয়নি'));
      }
      const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      const a = res.canceled ? null : res.assets[0];
      if (!a) return;
      if (a.fileSize && a.fileSize > 5 * 1024 * 1024) return setError(t('ছবিটা ৫ MB-এর বেশি বড়। অন্য ছবি বেছে নিন।'));
      // Edited picks are JPEG on both platforms; HEIC only slips through unedited.
      const mime = a.mimeType && /png|webp/.test(a.mimeType) ? a.mimeType : 'image/jpeg';
      setPhoto({ uri: a.uri, mime, base64: a.base64 ?? null });
      setShowAvatars(false);
    } catch {
      setError(t('ছবি খোলা যায়নি। আবার চেষ্টা করুন।'));
    }
  }

  const birthOk = !birth || /^\d{4}-\d{2}-\d{2}$/.test(birth);

  async function submit() {
    setError(null);
    if (!name.trim()) return setError(t('নাম লিখুন'));
    if (!birthOk) return setError(t('জন্মতারিখ এভাবে লিখুন: 1998-05-21'));
    try {
      await save.mutateAsync({
        displayName: name,
        username: username || null,
        bio,
        homeArea: home,
        travelStyle: style,
        dreamDestination: dream,
        theme,
        avatar,
        photo,
        priv: { phone, bloodGroup: blood, birthDate: birth || null, medicalNote: medical },
      });
      setSaved(true);
      setTimeout(() => router.back(), 700);
    } catch (e) {
      setError(t(e instanceof ProfileError ? ERRORS[e.code] : ERRORS.save));
    }
  }

  const th = THEMES[theme];
  const shown: AvatarRef = photo?.uri ?? avatar;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 120 }} showsVerticalScrollIndicator={false}>
        {/* Theme band with the photo overlapping it */}
        <View style={{ backgroundColor: th.band, paddingTop: insets.top + 12, paddingHorizontal: space.screenX, paddingBottom: 70, borderBottomLeftRadius: radius.panel, borderBottomRightRadius: radius.panel }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => router.back()} />
            <Txt size={18} weight={800} color={th.on}>
              {t('প্রোফাইল এডিট করুন')}
            </Txt>
            <View style={{ width: 48 }} />
          </View>
        </View>

        <View style={{ alignItems: 'center', marginTop: -62 }}>
          <Animated.View key={photo ? 'photo' : String(avatar)} entering={ZoomIn.duration(260)}>
            <Avatar id={shown} diameter={124} ring={colors.paper} />
          </Animated.View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: space.screenX }}>
            <PhotoAction icon={ImageIcon} label={t('গ্যালারি')} onPress={() => pick(false)} />
            {Platform.OS !== 'web' ? <PhotoAction icon={CameraIcon} label={t('ক্যামেরা')} onPress={() => pick(true)} /> : null}
            <PhotoAction label={t('অবতার')} emoji="🙂" active={showAvatars} onPress={() => setShowAvatars((v) => !v)} />
            {photo || isPhoto(avatar) ? (
              <PhotoAction
                icon={CloseIcon}
                label={t('ছবি সরান')}
                onPress={() => {
                  setPhoto(null);
                  setAvatar('av-1');
                }}
              />
            ) : null}
          </View>
          {showAvatars ? (
            <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOut} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 14, paddingHorizontal: space.screenX }}>
              {AVATAR_CHOICES.map((a) => (
                <Pressable
                  key={a}
                  onPress={() => {
                    setAvatar(a);
                    setPhoto(null);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: !photo && avatar === a }}
                >
                  <Avatar id={a} diameter={54} ring={!photo && avatar === a ? colors.teal : 'transparent'} />
                </Pressable>
              ))}
            </Animated.View>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: space.screenX, gap: 22, marginTop: 24 }}>
          <Section title={t('আপনার পরিচয়')}>
            <Field label={t('নাম')} required>
              <Input value={name} onChangeText={setName} maxLength={60} placeholder={t('যেমন: আয়েশা রহমান')} autoComplete="name" textContentType="name" />
            </Field>
            <Field label={t('ইউজারনেম')} hint={t('বন্ধুরা এই নামে খুঁজে পাবে')}>
              <View style={{ justifyContent: 'center' }}>
                <Input
                  value={username}
                  onChangeText={(v) => setUsername(v.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())}
                  maxLength={30}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="ayesha_travels"
                  style={{ paddingLeft: 34 }}
                />
                <Txt size={17} weight={700} color={colors.text3} style={{ position: 'absolute', left: 16 }}>
                  @
                </Txt>
              </View>
            </Field>
            <Field label={t('নিজের সম্পর্কে')} hint={`${bio.length}/300`}>
              <Input value={bio} onChangeText={setBio} maxLength={300} multiline placeholder={t('পাহাড় আর চা-বাগান ভালোবাসি, ছবি তুলতে পছন্দ করি')} style={{ height: 96, paddingTop: 14, textAlignVertical: 'top' }} />
            </Field>
            <Field label={t('কোথায় থাকেন')}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Input value={home} onChangeText={setHome} maxLength={80} placeholder={t('যেমন: উত্তরা, ঢাকা')} style={{ flex: 1 }} />
                <Pressable
                  onPress={async () => {
                    await refreshLocation(true);
                    const place = useLocationStore.getState().place;
                    if (place) setHome(place);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('বর্তমান অবস্থান')}
                  style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 18, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}
                >
                  {loc.status === 'asking' ? <ActivityIndicator color={colors.limeBright} /> : <LocateIcon size={22} color={colors.limeBright} strokeWidth={2.3} />}
                </Pressable>
              </View>
            </Field>
          </Section>

          <Section title={t('ভ্রমণের ধরন')}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {TRAVEL_STYLES.map((s) => (
                <ChipButton key={s.key} label={`${s.emoji}  ${t(s.label)}`} active={style === s.key} onPress={() => setStyle(style === s.key ? null : s.key)} />
              ))}
            </View>
          </Section>

          <Section title={t('স্বপ্নের গন্তব্য')}>
            <Input value={dream} onChangeText={setDream} maxLength={80} placeholder={t('যেমন: সেন্টমার্টিন')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
              {places
                .filter((d) => !dream || d.name[lang].toLowerCase().includes(dream.toLowerCase()))
                .slice(0, 8)
                .map((d) => (
                  <ChipButton key={d.slug} label={d.name[lang]} active={dream === d.name[lang]} onPress={() => setDream(d.name[lang])} small />
                ))}
            </ScrollView>
          </Section>

          <Section title={t('পাসপোর্টের রঙ')}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {(Object.keys(THEMES) as ThemeKey[]).map((k) => (
                <Pressable key={k} onPress={() => setTheme(k)} accessibilityRole="button" accessibilityLabel={k} accessibilityState={{ selected: theme === k }}>
                  <View
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 26,
                      backgroundColor: THEMES[k].band,
                      borderWidth: 3,
                      borderColor: theme === k ? colors.ink : colors.border,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {theme === k ? <CheckIcon size={22} color={THEMES[k].on} strokeWidth={3} /> : null}
                  </View>
                </Pressable>
              ))}
            </View>
          </Section>

          <Section title={t('জরুরি তথ্য')} icon={<Lock size={16} color={colors.teal} />} note={t('শুধু আপনি দেখবেন। বিপদে SOS পাঠালে কাজে লাগবে।')}>
            <Field label={t('মোবাইল নম্বর')}>
              <Input value={phone} onChangeText={(v) => setPhone(v.replace(/[^\d+\s-]/g, ''))} maxLength={20} keyboardType="phone-pad" placeholder="01XXXXXXXXX" textContentType="telephoneNumber" />
            </Field>
            <Field label={t('রক্তের গ্রুপ')}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {BLOOD_GROUPS.map((b) => (
                  <ChipButton key={b} label={b} active={blood === b} onPress={() => setBlood(blood === b ? null : b)} small />
                ))}
              </View>
            </Field>
            <Field label={t('জন্মতারিখ')} hint="YYYY-MM-DD">
              <Input
                value={birth}
                onChangeText={(v) => {
                  const d = v.replace(/\D/g, '').slice(0, 8);
                  setBirth([d.slice(0, 4), d.slice(4, 6), d.slice(6, 8)].filter(Boolean).join('-'));
                }}
                keyboardType="number-pad"
                placeholder="1998-05-21"
                style={!birthOk ? { borderColor: colors.red } : undefined}
              />
            </Field>
            <Field label={t('অ্যালার্জি বা স্বাস্থ্য তথ্য')}>
              <Input value={medical} onChangeText={setMedical} maxLength={300} multiline placeholder={t('যেমন: অ্যাজমা, পেনিসিলিনে অ্যালার্জি')} style={{ height: 80, paddingTop: 14, textAlignVertical: 'top' }} />
            </Field>
          </Section>

          {error ? (
            <Txt size={14.5} weight={600} color={colors.red} accessibilityLiveRegion="polite">
              {error}
            </Txt>
          ) : null}
        </View>
      </ScrollView>

      {/* Sticky save */}
      <View style={{ position: 'absolute', left: space.screenX, right: space.screenX, bottom: insets.bottom + 12 }}>
        <Pressable
          onPress={submit}
          disabled={save.isPending || saved}
          accessibilityRole="button"
          style={({ pressed }) => ({
            height: 62,
            borderRadius: 24,
            backgroundColor: saved ? colors.teal : colors.ink,
            borderBottomWidth: 5,
            borderBottomColor: saved ? colors.deepGreen : '#000',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}
        >
          {save.isPending ? (
            <>
              <ActivityIndicator color={colors.lime} />
              <Txt size={17} weight={800} color={colors.white}>
                {photo ? t('ছবি আপলোড হচ্ছে…') : t('সেভ হচ্ছে…')}
              </Txt>
            </>
          ) : saved ? (
            <Animated.View entering={ZoomIn} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <CheckIcon size={22} color={colors.limeBright} strokeWidth={3} />
              <Txt size={18} weight={800} color={colors.limeBright}>
                {t('সেভ হয়েছে')}
              </Txt>
            </Animated.View>
          ) : (
            <Txt size={18} weight={800} color={colors.white}>
              {t('সেভ করুন')}
            </Txt>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Section({ title, icon, note, children }: { title: string; icon?: ReactNode; note?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {icon}
          <Txt size={20} weight={800}>
            {title}
          </Txt>
        </View>
        {note ? (
          <Txt size={13.5} color={colors.text3}>
            {note}
          </Txt>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt size={14.5} weight={700} color={colors.text2}>
          {required ? `${label} *` : label}
        </Txt>
        {hint ? (
          <Txt size={13} color={colors.text4}>
            {hint}
          </Txt>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Input({ style, ...props }: TextInputProps) {
  const { lang } = useT();
  const [focus, setFocus] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.text4}
      {...props}
      onFocus={(e) => {
        setFocus(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocus(false);
        props.onBlur?.(e);
      }}
      style={[
        {
          minHeight: 56,
          borderRadius: 18,
          borderWidth: 2,
          borderBottomWidth: 4,
          borderColor: focus ? colors.ink : colors.border,
          backgroundColor: colors.white,
          paddingHorizontal: 16,
          fontSize: 16.5,
          fontFamily: uiFont(lang, 600),
          color: colors.ink,
        },
        style,
      ]}
    />
  );
}

function ChipButton({ label, active, onPress, small }: { label: string; active: boolean; onPress: () => void; small?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => ({
        height: small ? 40 : 46,
        paddingHorizontal: small ? 14 : 16,
        borderRadius: 23,
        justifyContent: 'center',
        backgroundColor: active ? colors.ink : colors.white,
        borderWidth: 2,
        borderBottomWidth: active ? 2 : 4,
        borderColor: active ? colors.ink : colors.border,
        transform: [{ scale: pressed ? 0.95 : 1 }],
      })}
    >
      <Txt size={small ? 14.5 : 15.5} weight={700} color={active ? colors.lime : colors.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}

function PhotoAction({
  icon: Icon,
  emoji,
  label,
  onPress,
  active,
}: {
  icon?: typeof CameraIcon;
  emoji?: string;
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 42,
        paddingHorizontal: 14,
        borderRadius: 21,
        backgroundColor: active ? colors.ink : colors.white,
        borderWidth: 2,
        borderColor: active ? colors.ink : colors.border,
        transform: [{ scale: pressed ? 0.95 : 1 }],
      })}
    >
      {Icon ? <Icon size={18} color={active ? colors.lime : colors.ink} strokeWidth={2.2} /> : <Txt size={15}>{emoji}</Txt>}
      <Txt size={14.5} weight={700} color={active ? colors.lime : colors.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}
