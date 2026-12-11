/**
 * S10 SOS, as in `TERRAVA App v3.dc.html`. Slide (never a single tap) to:
 * record an SOS event with the real GPS position (linked to the group trip that
 * is on now, so its members get the S18 alert) and open the 999 dialer. Trusted
 * contacts get an SMS with a map link, prepared for the traveller to send.
 * Cancelling ends the event for everyone.
 */
import { router } from 'expo-router';
import { Phone } from 'lucide-react-native';
import { useEffect, useState, useRef } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RoundButton } from '@/components/group';
import { BackIcon, CheckIcon, CloseIcon, PhoneIcon, PinIcon, PlusIcon, SendIcon, SirenIcon, UsersIcon } from '@/components/icons';
import { SLIDER_SOS, SlideToConfirm } from '@/components/SlideToConfirm';
import { Txt } from '@/components/Txt';
import { Avatar, Button3D, Raised } from '@/components/ui';
import { formatNumber, toBanglaDigits, useT, type Lang } from '@/i18n';
import { useSession } from '@/services/auth';
import { useGroups } from '@/services/groups';
import { useMyLocation } from '@/services/location';
import { activeGroup, call999, endSos, mapsLink, quickPosition, recordSos, smsContacts, useAddContact, useContacts, useRemoveContact } from '@/services/sos';
import { uiFont } from '@/theme/fonts';
import { colors } from '@/theme/tokens';

const coordText = (lat: number, lng: number, lang: Lang) => {
  const s = `${lat.toFixed(2)}° ${lang === 'bn' ? 'উ' : 'N'}, ${lng.toFixed(2)}° ${lang === 'bn' ? 'পূ' : 'E'}`;
  return lang === 'bn' ? toBanglaDigits(s) : s;
};

function Orb({ sent }: { sent: boolean }) {
  const rings = [0, 1, 2];
  const [vals] = useState(() => rings.map(() => new Animated.Value(0)));
  useEffect(() => {
    const anims = vals.map((v, i) =>
      Animated.loop(Animated.sequence([Animated.delay(i * (sent ? 350 : 700)), Animated.timing(v, { toValue: 1, duration: sent ? 1100 : 2100, easing: Easing.out(Easing.quad), useNativeDriver: true })])),
    );
    vals.forEach((v) => v.setValue(0));
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [sent, vals]);
  return (
    <View style={{ height: 300, alignItems: 'center', justifyContent: 'center' }}>
      {vals.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: 190,
            height: 190,
            borderRadius: 95,
            backgroundColor: colors.red,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.75] }) }],
          }}
        />
      ))}
      <View style={{ width: 210, height: 210, borderRadius: 105, backgroundColor: 'rgba(229,72,77,0.18)', position: 'absolute' }} />
      <View style={{ width: 190, height: 200, borderRadius: 95, backgroundColor: '#A92F33', position: 'absolute', top: 55 }} />
      <View style={{ width: 190, height: 190, borderRadius: 95, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', gap: 2, marginTop: -10 }}>
        <SirenIcon size={40} color={colors.white} strokeWidth={2.2} />
        <Txt font="label" size={34} weight={800} color={colors.white} style={{ letterSpacing: 2.7 }}>
          SOS
        </Txt>
      </View>
    </View>
  );
}

function ContactsSheet({ onClose }: { onClose: () => void }) {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const contacts = useContacts();
  const add = useAddContact();
  const remove = useRemoveContact();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('');
  const valid = name.trim().length >= 1 && /^\+?[0-9 -]{6,20}$/.test(phone.trim());
  const full = (contacts.data?.length ?? 0) >= 5;
  const input = { height: 52, fontSize: 16.5, fontFamily: uiFont(lang, 500), color: colors.white, backgroundColor: '#26282C', borderRadius: 16, paddingHorizontal: 14 } as const;

  async function submit() {
    try {
      await add.mutateAsync({ name, phone, relation });
      setName('');
      setPhone('');
      setRelation('');
    } catch {
      Alert.alert(t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।'));
    }
  }

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.ink }} contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30, gap: 12 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt size={22} weight={700} color={colors.white} style={{ flex: 1 }}>
            {t('বিশ্বস্ত মানুষ')}
          </Txt>
          <RoundButton icon={CloseIcon} label={t('বন্ধ করুন')} onPress={onClose} />
        </View>
        <Txt size={15} color={colors.text5}>
          {t('SOS পাঠালে এঁদের কাছে আপনার লোকেশনসহ SMS যাবে। সর্বোচ্চ ৫ জন।')}
        </Txt>
        {(contacts.data ?? []).map((c) => (
          <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#1E2024', borderRadius: 20, padding: 12 }}>
            <Avatar id={c.avatar} diameter={40} ring="#1E2024" />
            <View style={{ flex: 1 }}>
              <Txt size={16.5} weight={700} color={colors.white}>
                {c.relation ? `${c.name} · ${c.relation}` : c.name}
              </Txt>
              <Txt font="label" size={14} color={colors.text5}>
                {c.phone}
              </Txt>
            </View>
            <Pressable onPress={() => remove.mutate(c.id)} accessibilityRole="button" accessibilityLabel={t('সরান')} hitSlop={8}>
              <CloseIcon size={20} color={colors.text5} />
            </Pressable>
          </View>
        ))}
        {!full ? (
          <View style={{ gap: 10, marginTop: 6 }}>
            <TextInput value={name} onChangeText={setName} maxLength={60} placeholder={t('নাম, যেমন: মা')} placeholderTextColor={colors.text3} style={input} />
            <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={20} placeholder="01XXXXXXXXX" placeholderTextColor={colors.text3} style={input} />
            <TextInput value={relation} onChangeText={setRelation} maxLength={40} placeholder={t('সম্পর্ক (ঐচ্ছিক)')} placeholderTextColor={colors.text3} style={input} />
            <Button3D
              label={t('যোগ করুন')}
              icon={PlusIcon}
              tone="lime"
              height={52}
              fontSize={17}
              disabled={!valid || add.isPending}
              busy={add.isPending ? <ActivityIndicator color={colors.ink} /> : undefined}
              onPress={submit}
            />
          </View>
        ) : null}
      </ScrollView>
    </Modal>
  );
}

export default function Sos() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const contacts = useContacts();
  const groups = useGroups();
  const loc = useMyLocation();
  const [eventId, setEventId] = useState<string | null>(null);
  // 'none' = signed out (nothing to record); otherwise the state of the sos_events insert.
  const [record, setRecord] = useState<'none' | 'pending' | 'ok' | 'failed'>('none');
  const inflight = useRef<Promise<string | null> | null>(null);
  const lastPos = useRef<{ lat: number; lng: number; accuracy: number | null } | null>(null);
  const [sent, setSent] = useState<{ lat: number; lng: number } | null | 'none'>(null);
  const [sheet, setSheet] = useState(false);
  const [smsDone, setSmsDone] = useState(false);
  const group = activeGroup(groups.data);
  const list = contacts.data ?? [];
  const here = loc.status === 'granted' ? loc.coords : null;
  const isSent = sent !== null;
  const n = (v: number) => formatNumber(v, lang);

  function textBody(p: { lat: number; lng: number } | null) {
    const where = p ? mapsLink(p.lat, p.lng) : t('অবস্থান পাওয়া যায়নি');
    return lang === 'bn' ? `জরুরি! আমি বিপদে আছি, সাহায্য দরকার। আমার অবস্থান: ${where} (TERRAVA থেকে পাঠানো)` : `Emergency! I need help. My location: ${where} (sent from TERRAVA)`;
  }

  async function send() {
    // Open the dialer first: a call matters more than anything else on this screen.
    void call999();
    const pos = await quickPosition();
    lastPos.current = pos;
    setSent(pos ? { lat: pos.lat, lng: pos.lng } : 'none');
    await saveRecord();
  }

  /** Records the SOS so the group is alerted. The call is already open, so a failure only shows a retry. */
  async function saveRecord() {
    if (!session) return setRecord('none');
    setRecord('pending');
    const p = recordSos(session.user.id, group?.id ?? null, lastPos.current).catch(() => null);
    inflight.current = p;
    const id = await p;
    if (inflight.current !== p) return; // cancelled meanwhile; cancel() ends it
    setEventId(id);
    setRecord(id ? 'ok' : 'failed');
  }

  async function cancel() {
    // Wait for an insert still in flight, so a cancelled SOS never stays active for the group.
    const id = eventId ?? (inflight.current ? await inflight.current : null);
    inflight.current = null;
    if (id) await endSos(id, 'cancelled');
    setEventId(null);
    setRecord('none');
    setSent(null);
    setSmsDone(false);
  }

  const pos = sent && sent !== 'none' ? sent : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.ink }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('ফিরে যান')}
          style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: '#26282C', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }] })}
        >
          <BackIcon size={22} color={colors.white} />
        </Pressable>
        <Txt size={19} weight={700} color={colors.white} align="center" style={{ flex: 1 }}>
          {t('জরুরি সহায়তা')}
        </Txt>
        <View style={{ width: 48 }} />
      </View>

      <View style={{ marginTop: 30 }}>
        <Orb sent={isSent} />
      </View>

      {isSent ? (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: insets.bottom + 30, gap: 12 }}>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Txt size={28} weight={700} color={colors.white}>
              {t('SOS পাঠানো হয়েছে')}
            </Txt>
            <Txt size={17} color="#C9CBCF" align="center">
              {[
                t('৯৯৯-এ কল হচ্ছে…'),
                group && record === 'ok' ? (lang === 'bn' ? `${group.title}-এর সবাই সতর্ক হয়েছেন` : `Everyone in ${group.title} has been alerted`) : null,
                group && record === 'pending' ? t('গ্রুপকে জানানো হচ্ছে…') : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Txt>
            {record === 'failed' ? (
              <Pressable onPress={() => void saveRecord()} accessibilityRole="button" style={{ marginTop: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18, backgroundColor: colors.red }}>
                <Txt size={15} weight={700} color={colors.white} align="center">
                  {t('গ্রুপকে জানানো যায়নি · আবার চেষ্টা করুন')}
                </Txt>
              </Pressable>
            ) : null}
          </View>

          {list.length ? (
            <View style={{ backgroundColor: '#1E2024', borderRadius: 24, padding: 16, gap: 12 }}>
              {list.map((c) => (
                <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Avatar id={c.avatar} diameter={36} ring="#1E2024" />
                  <Txt size={17} weight={600} color={colors.white} style={{ flex: 1 }} numberOfLines={1}>
                    {c.name}
                  </Txt>
                  {smsDone ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <CheckIcon size={16} color={colors.lime} strokeWidth={2.6} />
                      <Txt size={15} weight={600} color={colors.lime}>
                        {t('SMS তৈরি')}
                      </Txt>
                    </View>
                  ) : null}
                </View>
              ))}
              <Button3D
                label={smsDone ? t('আবার SMS পাঠান') : t('সবাইকে লোকেশন SMS করুন')}
                icon={SendIcon}
                tone="lime"
                height={52}
                fontSize={16.5}
                onPress={() => {
                  void smsContacts(list.map((c) => c.phone), textBody(pos));
                  setSmsDone(true);
                }}
              />
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button3D label={t('আবার ৯৯৯')} icon={PhoneIcon} tone="red" height={56} fontSize={17} style={{ flex: 1 }} onPress={call999} />
          </View>
          <Raised face="#26282C" base="#000000" depth={6} radius={20} onPress={cancel} label={t('ভুল করে চাপা পড়েছে, বাতিল করুন')} faceStyle={{ height: 62, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
            <Txt size={18} weight={700} color={colors.white} numberOfLines={1}>
              {t('ভুল করে চাপা পড়েছে, বাতিল করুন')}
            </Txt>
          </Raised>
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 20, paddingBottom: insets.bottom + 24, gap: 14 }}>
          <Txt size={18} color="#C9CBCF" align="center">
            {list.length
              ? lang === 'bn'
                ? `স্লাইড করলে ৯৯৯-এ কল যাবে এবং নিচের ${n(list.length)} জনকে আপনার লোকেশন পাঠানো যাবে।`
                : `Slide to call 999 and send your location to the ${list.length} ${list.length === 1 ? 'person' : 'people'} below.`
              : t('স্লাইড করলে ৯৯৯-এ কল যাবে। বিশ্বস্ত মানুষ যোগ করলে তাঁদের লোকেশন পাঠানো যাবে।')}
          </Txt>

          <Pressable
            onPress={() => (session ? setSheet(true) : router.push('/sign-in'))}
            accessibilityRole="button"
            style={({ pressed }) => ({ backgroundColor: '#1E2024', borderRadius: 24, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}
          >
            {list.length ? (
              <View style={{ flexDirection: 'row' }}>
                {list.slice(0, 3).map((c, i) => (
                  <View key={c.id} style={{ marginLeft: i ? -10 : 0 }}>
                    <Avatar id={c.avatar} diameter={40} ring="#1E2024" />
                  </View>
                ))}
              </View>
            ) : (
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#26282C', alignItems: 'center', justifyContent: 'center' }}>
                <UsersIcon size={20} color={colors.lime} />
              </View>
            )}
            <Txt size={16.5} weight={600} color={colors.white} style={{ flex: 1 }} numberOfLines={1}>
              {list.length ? list.map((c) => c.name).join(', ') : t('বিশ্বস্ত মানুষ যোগ করুন')}
            </Txt>
            <Txt size={15} weight={600} color={colors.lime}>
              {list.length ? t('বদলান') : t('যোগ')}
            </Txt>
          </Pressable>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <PinIcon size={17} color={colors.text5} />
            <Txt size={15} color={colors.text5} numberOfLines={1} style={{ flexShrink: 1 }}>
              {here ? [loc.place, coordText(here.lat, here.lng, lang)].filter(Boolean).join(' · ') : t('লোকেশন চালু করলে অবস্থান পাঠানো যাবে')}
            </Txt>
          </View>

          <View style={{ flex: 1 }} />
          <SlideToConfirm label={t('স্লাইড করে SOS পাঠান')} icon={Phone} onConfirm={send} palette={SLIDER_SOS} />
        </View>
      )}

      {sheet ? <ContactsSheet onClose={() => setSheet(false)} /> : null}
    </View>
  );
}
