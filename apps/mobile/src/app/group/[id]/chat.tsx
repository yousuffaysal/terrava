/**
 * S19 group chat, as in `TERRAVA App v3.dc.html`: pinned message, photo
 * messages, the leader's meeting-point card with "যাচ্ছি", and the safety
 * check-in ("আমি নিরাপদ"). Messages arrive over Realtime; "online" is Supabase
 * Presence. Leaders long-press a message to pin it.
 */
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clock, IconDot, RoundButton } from '@/components/group';
import { groupPath } from '@/components/GroupHub';
import { BackIcon, CheckIcon, FlagIcon, ImageIcon, MapIcon, MegaphoneIcon, PinPushIcon, PlusIcon, SendIcon, ShieldCheckIcon } from '@/components/icons';
import { MeetingSheet } from '@/components/MeetingSheet';
import { Txt } from '@/components/Txt';
import { Avatar, Button3D } from '@/components/ui';
import { formatNumber, timeAgo, useT } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/services/auth';
import { isLeader, useAck, useGroup, useMark, useMessages, usePin, useRollCalls, useSendMessage, useStartRoll, type Message, type RollCall } from '@/services/groups';
import { uiFont } from '@/theme/fonts';
import { colors, themed } from '@/theme/tokens';

type Item = { type: 'msg'; m: Message } | { type: 'safety'; r: RollCall };

function usePresence(tripId: string | undefined, uid: string | undefined) {
  const [online, setOnline] = useState(0);
  useEffect(() => {
    if (!tripId || !uid) return;
    const ch = supabase.channel(`presence:${tripId}`, { config: { presence: { key: uid } } });
    ch.on('presence', { event: 'sync' }, () => setOnline(Object.keys(ch.presenceState()).length)).subscribe((status) => {
      if (status === 'SUBSCRIBED') void ch.track({ at: new Date().toISOString() });
    });
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [tripId, uid]);
  return online;
}

export default function GroupChat() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const uid = session?.user.id;
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = useGroup(id);
  const messages = useMessages(id);
  const rolls = useRollCalls(id);
  const send = useSendMessage(id ?? '');
  const ack = useAck(id ?? '');
  const pin = usePin(id ?? '');
  const mark = useMark(id ?? '');
  const startRoll = useStartRoll(id ?? '');
  const online = usePresence(id, uid);
  const [text, setText] = useState('');
  const [menu, setMenu] = useState(false);
  const [meeting, setMeeting] = useState(false);
  const g = group.data;
  const leader = isLeader(g);
  const member = (userId: string) => g?.members.find((m) => m.userId === userId);

  const pinned = [...(messages.data ?? [])].reverse().find((m) => m.pinned);
  const safety = (rolls.data ?? []).find((r) => r.kind === 'safety' && !r.closedAt);
  const items: Item[] = [...(messages.data ?? []).map((m): Item => ({ type: 'msg', m })), ...(safety ? [{ type: 'safety', r: safety } as Item] : [])].sort((a, b) =>
    (b.type === 'msg' ? b.m.createdAt : b.r.createdAt).localeCompare(a.type === 'msg' ? a.m.createdAt : a.r.createdAt),
  );

  async function sendText() {
    const body = text.trim();
    if (!body) return;
    setText('');
    try {
      await send.mutateAsync({ body });
    } catch {
      setText(body);
      Alert.alert(t('মেসেজ পাঠানো যায়নি'));
    }
  }

  async function sendPhotos() {
    setMenu(false);
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 4, quality: 0.7 });
    if (r.canceled) return;
    try {
      await send.mutateAsync({ body: text.trim() || undefined, photos: r.assets.map((a) => ({ uri: a.uri, mime: a.mimeType ?? 'image/jpeg' })) });
      setText('');
    } catch {
      Alert.alert(t('ছবি পাঠানো যায়নি'));
    }
  }

  function onLong(m: Message) {
    if (!leader) return;
    pin.mutate({ id: m.id, pinned: !m.pinned });
  }

  function renderItem({ item }: { item: Item }) {
    if (item.type === 'safety') {
      const r = item.r;
      const total = g?.members.length ?? 0;
      const safe = r.marked.length;
      const mine = !!uid && r.marked.includes(uid);
      return (
        <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconDot icon={ShieldCheckIcon} bg={themed('#DDF2E3', '#11301F')} />
            <View style={{ flex: 1 }}>
              <Txt size={17} weight={700}>
                {t('সেফটি চেক-ইন')}
              </Txt>
              <Txt size={14.5} color={colors.text2}>
                {lang === 'bn' ? `${formatNumber(safe, lang)} / ${formatNumber(total, lang)} জন নিরাপদ জানিয়েছেন` : `${safe} / ${total} have said they’re safe`}
              </Txt>
            </View>
          </View>
          <View style={{ height: 12, borderRadius: 99, backgroundColor: themed('#ECEAE3', '#1C352E'), overflow: 'hidden' }}>
            <View style={{ width: `${total ? (safe / total) * 100 : 0}%`, height: '100%', borderRadius: 99, backgroundColor: '#3DBE6E' }} />
          </View>
          <Button3D
            label={mine ? t('নিরাপদ জানানো হয়েছে') : t('আমি নিরাপদ')}
            icon={CheckIcon}
            height={50}
            fontSize={17}
            tone={mine ? 'white' : 'teal'}
            disabled={mark.isPending || mine}
            onPress={() => {
              // Marking safe is one-way here; undoing a safety check-in by accident would alarm the group.
              if (!mine) mark.mutate({ rollId: r.id, on: false });
            }}
          />
        </View>
      );
    }
    const m = item.m;
    const who = member(m.userId);
    const mine = m.userId === uid;
    if (m.kind === 'meeting') {
      const going = !!uid && m.acks.includes(uid);
      return (
        <Pressable onLongPress={() => onLong(m)} style={{ backgroundColor: colors.lime, borderRadius: 22, borderBottomWidth: 5, borderBottomColor: colors.limeDark, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconDot icon={FlagIcon} bg={colors.ink} color={colors.lime} />
          <View style={{ flex: 1 }}>
            <Txt color={colors.ink} size={14} weight={600}>
              {`${who?.name.split(' ')[0] ?? ''} ${t('মিটিং পয়েন্ট ঘোষণা করেছেন')}`}
            </Txt>
            <Txt color={colors.ink} size={17} weight={700}>
              {[m.meetingPlace, m.meetingAt ? clock(m.meetingAt, lang) : null].filter(Boolean).join(' · ')}
            </Txt>
            {m.acks.length ? (
              <Txt color={colors.ink} size={13.5} weight={600}>
                {lang === 'bn' ? `${formatNumber(m.acks.length, lang)} জন যাচ্ছেন` : `${m.acks.length} going`}
              </Txt>
            ) : null}
          </View>
          <Pressable
            onPress={() => ack.mutate({ messageId: m.id, on: going })}
            accessibilityRole="button"
            accessibilityState={{ selected: going }}
            style={({ pressed }) => ({ height: 40, paddingHorizontal: 14, borderRadius: 13, backgroundColor: going ? colors.surface : colors.ink, flexDirection: 'row', alignItems: 'center', gap: 6, transform: [{ scale: pressed ? 0.94 : 1 }] })}
          >
            {going ? <CheckIcon size={16} color={(going ? colors.text : colors.ink)} strokeWidth={2.6} /> : null}
            <Txt size={15} weight={700} color={going ? colors.text : colors.white}>
              {t('যাচ্ছি')}
            </Txt>
          </Pressable>
        </Pressable>
      );
    }
    if (m.kind === 'announcement') {
      return (
        <Pressable onLongPress={() => onLong(m)} style={{ backgroundColor: themed('#FFF6E4', '#2E2612'), borderWidth: 2, borderBottomWidth: 5, borderColor: themed('#F0DDB5', '#5A4520'), borderRadius: 22, padding: 14, flexDirection: 'row', gap: 12 }}>
          <IconDot icon={MegaphoneIcon} bg={themed('#FFF1D6', '#33280F')} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt color={colors.ink} size={16.5} weight={700}>
              {m.body}
            </Txt>
            <Txt size={13.5} color={colors.text2}>
              {[who?.name.split(' ')[0], t('লিডারের ঘোষণা'), timeAgo(m.createdAt, lang)].filter(Boolean).join(' · ')}
            </Txt>
          </View>
        </Pressable>
      );
    }
    const photos = m.photoUrls;
    const bubble = (
      <View
        style={{
          backgroundColor: mine ? colors.ink : colors.surface,
          borderWidth: mine ? 0 : 2,
          borderBottomWidth: mine ? 0 : 5,
          borderColor: colors.border,
          borderRadius: 22,
          borderBottomLeftRadius: mine ? 22 : 6,
          borderBottomRightRadius: mine ? 6 : 22,
          padding: photos.length ? 8 : 0,
          gap: 8,
          width: photos.length ? 280 : undefined,
          maxWidth: 290,
        }}
      >
        {photos.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {photos.map((u) => (
              <Image key={u} source={{ uri: u }} style={{ width: photos.length === 1 ? 260 : 127, height: photos.length === 1 ? 180 : 110, borderRadius: 16 }} contentFit="cover" transition={200} />
            ))}
          </View>
        ) : null}
        {m.body ? (
          <Txt size={16} color={mine ? colors.white : colors.text} style={{ paddingHorizontal: photos.length ? 6 : 14, paddingTop: photos.length ? 0 : 10, paddingBottom: photos.length ? 4 : 10 }}>
            {m.body}
          </Txt>
        ) : null}
      </View>
    );
    return (
      <Pressable onLongPress={() => onLong(m)} delayLongPress={350} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', justifyContent: mine ? 'flex-end' : 'flex-start' }}>
        {!mine && who ? <Avatar id={who.avatar} diameter={34} ring={colors.paper} /> : null}
        <View style={{ gap: 4, alignItems: mine ? 'flex-end' : 'flex-start' }}>
          {!mine ? (
            <Txt size={13.5} weight={600} color={colors.text2} style={{ paddingLeft: 4 }}>
              {who?.name.split(' ')[0] ?? ''}
            </Txt>
          ) : null}
          {bubble}
          {m.pinned ? (
            <Txt size={12.5} weight={600} color={colors.text3}>
              {t('পিন করা')}
            </Txt>
          ) : null}
        </View>
      </Pressable>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <RoundButton icon={BackIcon} label={t('ফিরে যান')} onPress={() => router.back()} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={18} weight={700} numberOfLines={1}>
            {g?.title ?? '…'}
          </Txt>
          <Txt size={14} color={colors.text2}>
            {g ? (lang === 'bn' ? `${formatNumber(g.members.length, lang)} জন · ${formatNumber(online, lang)} জন অনলাইনে` : `${g.members.length} members · ${online} online`) : ''}
          </Txt>
        </View>
        {id ? <RoundButton icon={MapIcon} label={t('ম্যাপ')} dark onPress={() => router.push(groupPath(id, 'map'))} /> : null}
      </View>

      {pinned ? (
        <View style={{ marginHorizontal: 20, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14 }}>
          <PinPushIcon size={20} color={colors.text} />
          <Txt size={15} weight={600} numberOfLines={2} style={{ flex: 1 }}>
            {`${t('পিন করা')}: ${pinned.kind === 'meeting' ? pinned.meetingPlace : (pinned.body ?? t('ছবি'))}`}
          </Txt>
        </View>
      ) : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {messages.isLoading ? (
          <ActivityIndicator color={colors.teal} style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            inverted
            data={items}
            keyExtractor={(it) => (it.type === 'msg' ? it.m.id : `roll-${it.r.id}`)}
            renderItem={renderItem}
            contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 14, gap: 14 }}
            keyboardShouldPersistTaps="handled"
            ListFooterComponent={
              !items.length ? (
                <Txt size={15} color={colors.text3} align="center" style={{ paddingVertical: 30 }}>
                  {t('এখনো কোনো মেসেজ নেই। দলকে হ্যালো বলুন!')}
                </Txt>
              ) : undefined
            }
          />
        )}

        {menu ? (
          <View style={{ marginHorizontal: 16, marginBottom: 8, backgroundColor: colors.surface, borderRadius: 22, borderWidth: 2, borderColor: colors.border, padding: 8, gap: 4 }}>
            {[
              { icon: ImageIcon, label: t('ছবি পাঠান'), on: sendPhotos, show: true },
              { icon: FlagIcon, label: t('মিটিং পয়েন্ট দিন'), on: () => (setMenu(false), setMeeting(true)), show: leader },
              {
                icon: ShieldCheckIcon,
                label: t('সেফটি চেক-ইন শুরু করুন'),
                on: () => {
                  setMenu(false);
                  startRoll.mutate({ kind: 'safety', label: t('সেফটি চেক-ইন') });
                },
                show: leader,
              },
            ]
              .filter((o) => o.show)
              .map((o) => (
                <Pressable key={o.label} onPress={o.on} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, backgroundColor: pressed ? colors.paper : 'transparent' })}>
                  <o.icon size={22} color={colors.text} />
                  <Txt size={16} weight={600}>
                    {o.label}
                  </Txt>
                </Pressable>
              ))}
          </View>
        ) : null}

        <View style={{ marginHorizontal: 16, marginBottom: insets.bottom + 12, height: 62, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.outline, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 10, paddingRight: 6 }}>
          <Pressable onPress={() => setMenu(!menu)} accessibilityRole="button" accessibilityLabel={t('আরও')} hitSlop={6} style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: menu ? colors.paper : 'transparent' }}>
            <PlusIcon size={24} color={colors.text} strokeWidth={2.3} />
          </Pressable>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('মেসেজ লিখুন')}
            placeholderTextColor={colors.text3}
            maxLength={2000}
            onSubmitEditing={sendText}
            returnKeyType="send"
            style={{ flex: 1, fontSize: 17, fontFamily: uiFont(lang, 500), color: colors.text }}
          />
          <Pressable
            onPress={sendText}
            disabled={!text.trim() || send.isPending}
            accessibilityRole="button"
            accessibilityLabel={t('পাঠান')}
            style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 15, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', opacity: text.trim() ? 1 : 0.5, transform: [{ scale: pressed ? 0.92 : 1 }] })}
          >
            {send.isPending ? <ActivityIndicator color={colors.lime} /> : <SendIcon size={21} color={colors.lime} />}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {meeting && id ? <MeetingSheet tripId={id} fallback={g?.destination?.lat != null && g.destination.lng != null ? { lat: g.destination.lat, lng: g.destination.lng } : null} onClose={() => setMeeting(false)} /> : null}
    </View>
  );
}
