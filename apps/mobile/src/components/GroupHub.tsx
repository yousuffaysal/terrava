/**
 * S16 group hub, as in `TERRAVA App v3.dc.html`: the lime trip card, the
 * leader's latest announcement, the open poll, and the four tools (map, chat,
 * roll call, expenses). Below the design's fold: members and roles, the invite
 * code, and leader actions. Everything is live data for one group.
 */
import * as Clipboard from 'expo-clipboard';
import { router, type Href } from 'expo-router';
import { useState, type ComponentType } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Share, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconDot, RoundButton } from '@/components/group';
import { ChatIcon, CheckIcon, CloseIcon, CopyIcon, MapIcon, MegaphoneIcon, PlusIcon, RollIcon, ShareIcon, SirenIcon, WalletIcon } from '@/components/icons';
import { Txt } from '@/components/Txt';
import { Avatar, Button3D, Raised } from '@/components/ui';
import { formatNumber, timeAgo, useT, type Lang } from '@/i18n';
import { useSession } from '@/services/auth';
import {
  inviteLink,
  isLeader,
  useCreatePoll,
  useGroupSos,
  useMessages,
  usePolls,
  useSendMessage,
  useSetRole,
  useSharePhone,
  useVote,
  type Group,
  type Poll,
} from '@/services/groups';
import { BN_MONTHS, EN_MONTHS } from '@/utils/dates';
import { toBanglaDigits } from '@/i18n';
import { uiFont } from '@/theme/fonts';
import { colors, themed } from '@/theme/tokens';

type IconT = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** "১২–১৪ ডিসেম্বর" / "12–14 December" (months spelled out when they differ). */
export function groupDates(start: string | null, end: string | null, lang: Lang) {
  if (!start) return '';
  const a = new Date(`${start}T00:00:00`);
  const b = new Date(`${end ?? start}T00:00:00`);
  const n = (v: number) => (lang === 'bn' ? toBanglaDigits(String(v)) : String(v));
  const m = (d: Date) => (lang === 'bn' ? BN_MONTHS : EN_MONTHS)[d.getMonth()];
  if (start === (end ?? start)) return `${n(a.getDate())} ${m(a)}`;
  if (a.getMonth() === b.getMonth()) return `${n(a.getDate())}–${n(b.getDate())} ${m(a)}`;
  return `${n(a.getDate())} ${m(a)} – ${n(b.getDate())} ${m(b)}`;
}

export const groupPath = (id: string, sub?: 'map' | 'chat' | 'tools', extra?: Record<string, string>) =>
  ({ pathname: sub ? `/group/[id]/${sub}` : '/group/[id]', params: { id, ...extra } }) as unknown as Href;

export function GroupCard({ g, onPress }: { g: Group; onPress?: () => void }) {
  const { lang } = useT();
  return (
    <Raised face={colors.lime} base={colors.limeDark} depth={6} radius={26} onPress={onPress} label={g.title} faceStyle={{ paddingVertical: 16, paddingHorizontal: 18, gap: 12 }}>
      <View>
        <Txt color={colors.ink} size={23} weight={700} numberOfLines={2}>
          {g.title}
        </Txt>
        <Txt color={colors.ink} size={15.5} numberOfLines={1}>
          {[g.destination?.[lang === 'bn' ? 'name_bn' : 'name_en'], groupDates(g.startDate, g.endDate, lang)].filter(Boolean).join(' · ')}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row' }}>
          {g.members.slice(0, 5).map((m, i) => (
            <View key={m.userId} style={{ marginLeft: i ? -10 : 0 }}>
              <Avatar id={m.avatar} diameter={34} ring={colors.lime} />
            </View>
          ))}
        </View>
        <Txt color={colors.ink} size={16} weight={700}>
          {lang === 'bn' ? `${formatNumber(g.members.length, lang)} জন সদস্য` : `${g.members.length} ${g.members.length === 1 ? 'member' : 'members'}`}
        </Txt>
      </View>
    </Raised>
  );
}

function ToolTile({ icon: I, label, bg, fg = colors.ink, onPress }: { icon: IconT; label: string; bg: string; fg?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, transform: [{ scale: pressed ? 0.93 : 1 }] })}>
      <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: bg, borderBottomWidth: 5, borderBottomColor: 'rgba(20,21,24,0.1)', alignItems: 'center', justifyContent: 'center' }}>
        <I size={26} color={fg} strokeWidth={2.1} />
      </View>
      <Txt size={14.5} weight={600}>
        {label}
      </Txt>
    </Pressable>
  );
}

function PollCard({ poll, tripId }: { poll: Poll; tripId: string }) {
  const { t, lang } = useT();
  const vote = useVote(tripId);
  const top = Math.max(...poll.options.map((o) => o.votes));
  return (
    <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 16, gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
        <Txt size={17} weight={700} style={{ flex: 1 }}>
          {poll.question}
        </Txt>
        <Txt size={14} color={colors.text2}>
          {lang === 'bn' ? `${formatNumber(poll.total, lang)} ভোট` : `${poll.total} ${poll.total === 1 ? 'vote' : 'votes'}`}
        </Txt>
      </View>
      {poll.options.map((o) => {
        const mine = poll.myOption === o.id;
        const lead = o.votes > 0 && o.votes === top;
        const pct = poll.total ? (o.votes / poll.total) * 100 : 0;
        return (
          <Pressable
            key={o.id}
            disabled={poll.closed || vote.isPending}
            onPress={() => vote.mutate({ pollId: poll.id, optionId: o.id })}
            accessibilityRole="radio"
            accessibilityState={{ selected: mine }}
            style={({ pressed }) => ({
              height: 42,
              borderRadius: 14,
              overflow: 'hidden',
              backgroundColor: mine ? themed('#EEF7C9', '#2A3A1C') : colors.paper,
              borderWidth: 2,
              borderColor: mine ? colors.limeDark : colors.border,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 14,
              gap: 10,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, backgroundColor: mine || lead ? 'rgba(205,232,74,0.55)' : themed('#E9E7E0', '#1C352E') }} />
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {mine ? <CheckIcon size={18} color={(mine ? colors.ink : colors.text)} strokeWidth={2.6} /> : null}
              <Txt color={(mine ? colors.ink : colors.text)} size={16.5} weight={mine ? 700 : 600} numberOfLines={1} style={{ flexShrink: 1 }}>
                {o.label}
              </Txt>
            </View>
            <Txt color={(mine ? colors.ink : colors.text)} size={16} weight={700}>
              {formatNumber(o.votes, lang)}
            </Txt>
          </Pressable>
        );
      })}
      {poll.closed ? (
        <Txt size={13.5} color={colors.text3}>
          {t('ভোট বন্ধ')}
        </Txt>
      ) : null}
    </View>
  );
}

function PhoneRow({ g }: { g: Group }) {
  const { t, lang } = useT();
  const session = useSession();
  const share = useSharePhone(g.id);
  const mine = g.members.find((m) => m.userId === session?.user.id);
  const [phone, setPhone] = useState(mine?.phone ?? '');
  const valid = /^\+?[0-9 -]{6,20}$/.test(phone.trim());
  if (!mine) return null;
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 8 }}>
      <Txt size={14.5} color={colors.text2}>
        {mine.phone ? t('আপনার নম্বর দলের সাথে শেয়ার করা আছে (জরুরি কলের জন্য)।') : t('জরুরি অবস্থায় দল যেন কল করতে পারে, নম্বর শেয়ার করুন।')}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="01XXXXXXXXX"
          placeholderTextColor={colors.text5}
          maxLength={20}
          style={{ flex: 1, height: 46, borderRadius: 14, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.paper, paddingHorizontal: 12, fontSize: 16, fontFamily: uiFont(lang, 600), color: colors.text }}
        />
        <Pressable
          disabled={share.isPending || phone.trim() === (mine.phone ?? '') || (!!phone.trim() && !valid)}
          onPress={() => share.mutate(phone.trim() || null)}
          accessibilityRole="button"
          style={({ pressed }) => ({ height: 46, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.ink, justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
        >
          <Txt size={15} weight={700} color={colors.lime}>
            {phone.trim() || !mine.phone ? t('সেভ') : t('সরান')}
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}

function Composer({ kind, tripId, onClose }: { kind: 'announcement' | 'poll'; tripId: string; onClose: () => void }) {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const send = useSendMessage(tripId);
  const poll = useCreatePoll(tripId);
  const [text, setText] = useState('');
  const [options, setOptions] = useState(['', '']);
  const busy = send.isPending || poll.isPending;
  const filled = options.map((o) => o.trim()).filter(Boolean);
  const ok = kind === 'announcement' ? text.trim().length >= 2 : text.trim().length >= 2 && filled.length >= 2;
  const input = { fontSize: 17, fontFamily: uiFont(lang, 500), color: colors.text, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12 };

  async function submit() {
    try {
      if (kind === 'announcement') await send.mutateAsync({ kind: 'announcement', body: text });
      else await poll.mutateAsync({ question: text, options: filled });
      onClose();
    } catch {
      Alert.alert(t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।'));
    }
  }

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30, gap: 12 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt size={22} weight={700} style={{ flex: 1 }}>
            {kind === 'announcement' ? t('ঘোষণা দিন') : t('ভোট তৈরি করুন')}
          </Txt>
          <RoundButton icon={CloseIcon} label={t('বন্ধ করুন')} onPress={onClose} />
        </View>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline={kind === 'announcement'}
          maxLength={kind === 'announcement' ? 1000 : 160}
          autoFocus
          placeholder={kind === 'announcement' ? t('যেমন: রাত ১০টায় বাস কাউন্টারে সবাই থাকবেন।') : t('প্রশ্ন, যেমন: দ্বিতীয় দিন সকালে কোথায়?')}
          placeholderTextColor={colors.text5}
          style={[input, kind === 'announcement' ? { minHeight: 120, textAlignVertical: 'top' } : null]}
        />
        {kind === 'poll'
          ? options.map((o, i) => (
              <TextInput
                key={i}
                value={o}
                maxLength={80}
                onChangeText={(v) => setOptions(options.map((x, k) => (k === i ? v : x)))}
                placeholder={`${t('বিকল্প')} ${formatNumber(i + 1, lang)}`}
                placeholderTextColor={colors.text5}
                style={input}
              />
            ))
          : null}
        {kind === 'poll' && options.length < 6 ? (
          <Pressable onPress={() => setOptions([...options, ''])} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
            <PlusIcon size={20} color={colors.teal} />
            <Txt size={16} weight={700} color={colors.teal}>
              {t('আরেকটি বিকল্প')}
            </Txt>
          </Pressable>
        ) : null}
        <Button3D
          label={kind === 'announcement' ? t('সবাইকে জানান') : t('ভোট শুরু করুন')}
          icon={kind === 'announcement' ? MegaphoneIcon : CheckIcon}
          onPress={submit}
          disabled={!ok || busy}
          busy={busy ? <ActivityIndicator color={colors.limeBright} /> : undefined}
          style={{ marginTop: 8 }}
        />
      </ScrollView>
    </Modal>
  );
}

export function GroupHub({ g }: { g: Group }) {
  const { t, lang } = useT();
  const session = useSession();
  const messages = useMessages(g.id);
  const polls = usePolls(g.id);
  const sos = useGroupSos();
  const setRole = useSetRole(g.id);
  const [compose, setCompose] = useState<'announcement' | 'poll' | null>(null);
  const [copied, setCopied] = useState(false);
  const leader = isLeader(g);
  const owner = g.myRole === 'owner';

  const announcement = [...(messages.data ?? [])].reverse().find((m) => m.kind === 'announcement' || m.kind === 'meeting');
  const author = (id: string) => g.members.find((m) => m.userId === id);
  const openPoll = (polls.data ?? []).find((p) => !p.closed) ?? polls.data?.[0];
  const alert = (sos.data ?? []).find((s) => s.tripId === g.id);
  const link = g.inviteCode ? inviteLink(g.inviteCode) : null;

  return (
    <View style={{ gap: 12 }}>
      {alert ? (
        <Raised face={colors.red} base="#A92F33" depth={5} radius={22} onPress={() => router.push({ pathname: '/group/sos/[id]', params: { id: alert.id } } as unknown as Href)} faceStyle={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconDot icon={SirenIcon} bg={colors.surface} color={colors.red} />
          <View style={{ flex: 1 }}>
            <Txt size={16.5} weight={700} color={colors.white}>
              {`${author(alert.userId)?.name ?? t('একজন সদস্য')} ${t('জরুরি সহায়তা চেয়েছেন')}`}
            </Txt>
            <Txt size={14} color="#FFE1DA">
              {timeAgo(alert.createdAt, lang)}
            </Txt>
          </View>
        </Raised>
      ) : null}

      <GroupCard g={g} />

      {announcement ? (
        <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <IconDot icon={MegaphoneIcon} bg={themed('#FFF1D6', '#33280F')} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size={16.5} weight={700}>
              {announcement.kind === 'meeting' ? `${t('মিটিং পয়েন্ট')}: ${announcement.meetingPlace ?? ''}` : announcement.body}
            </Txt>
            <Txt size={14} color={colors.text2}>
              {[author(announcement.userId)?.name.split(' ')[0], t('লিডারের ঘোষণা'), timeAgo(announcement.createdAt, lang)].filter(Boolean).join(' · ')}
            </Txt>
          </View>
        </View>
      ) : leader ? (
        <Pressable onPress={() => setCompose('announcement')} accessibilityRole="button" style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: colors.text5, borderRadius: 24, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconDot icon={MegaphoneIcon} bg={themed('#FFF1D6', '#33280F')} />
          <Txt size={16} weight={600} color={colors.text2} style={{ flex: 1 }}>
            {t('প্রথম ঘোষণা দিন: কখন, কোথায় সবাই থাকবেন')}
          </Txt>
        </Pressable>
      ) : null}

      {openPoll ? <PollCard poll={openPoll} tripId={g.id} /> : null}

      <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
        <ToolTile icon={MapIcon} label={t('ম্যাপ')} bg={colors.ink} fg={colors.lime} onPress={() => router.push(groupPath(g.id, 'map'))} />
        <ToolTile icon={ChatIcon} label={t('চ্যাট')} bg={themed('#DCEEFA', '#10283A')} onPress={() => router.push(groupPath(g.id, 'chat'))} />
        <ToolTile icon={RollIcon} label={t('হাজিরা')} bg={themed('#DDF2E3', '#11301F')} onPress={() => router.push(groupPath(g.id, 'tools', { tab: 'roll' }))} />
        <ToolTile icon={WalletIcon} label={t('খরচ')} bg={themed('#F6E7CF', '#33280F')} onPress={() => router.push(groupPath(g.id, 'tools', { tab: 'expense' }))} />
      </View>

      {leader ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
          <Button3D label={t('ঘোষণা')} icon={MegaphoneIcon} tone="white" height={50} fontSize={16} style={{ flex: 1 }} onPress={() => setCompose('announcement')} />
          <Button3D label={t('নতুন ভোট')} icon={PlusIcon} tone="white" height={50} fontSize={16} style={{ flex: 1 }} onPress={() => setCompose('poll')} />
        </View>
      ) : null}

      {link ? (
        <Raised face={colors.ink} base="#000000" depth={6} radius={26} faceStyle={{ padding: 16, gap: 10 }}>
          <Txt size={17} weight={700} color={colors.white}>
            {t('বন্ধুদের যুক্ত করুন')}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Txt font="label" size={22} weight={800} color={colors.lime}>
                {g.inviteCode}
              </Txt>
              <Txt font="label" size={13} weight={600} color={colors.text5} numberOfLines={1}>
                {link.replace('https://', '')}
              </Txt>
            </View>
            <Raised
              face="#26282C"
              base="#000000"
              depth={3}
              radius={21}
              label={t('লিংক কপি করুন')}
              onPress={async () => {
                await Clipboard.setStringAsync(link);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              faceStyle={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}
            >
              {copied ? <CheckIcon size={20} color={colors.lime} strokeWidth={2.6} /> : <CopyIcon size={20} color={colors.white} />}
            </Raised>
            <Raised
              face={colors.lime}
              base={colors.limeDark}
              depth={3}
              radius={21}
              label={t('শেয়ার করুন')}
              onPress={() => void Share.share({ message: `${t('TERRAVA-তে আমাদের গ্রুপ ট্রিপে যোগ দিন')}: ${g.title}\n${link}\n${t('কোড')}: ${g.inviteCode}` })}
              faceStyle={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}
            >
              <ShareIcon size={20} color={colors.ink} />
            </Raised>
          </View>
        </Raised>
      ) : null}

      <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, paddingVertical: 12, paddingHorizontal: 16, gap: 12 }}>
        <Txt size={17} weight={700}>
          {t('সদস্য')}
        </Txt>
        {g.members.map((m) => {
          const me = m.userId === session?.user.id;
          const roleLabel = m.role === 'owner' ? t('ট্যুর লিডার') : m.role === 'leader' ? t('সহকারী লিডার') : lang === 'bn' ? 'সদস্য' : 'Member';
          return (
            <View key={m.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar id={m.avatar} diameter={40} ring={colors.white} />
              <View style={{ flex: 1 }}>
                <Txt size={16.5} weight={700} numberOfLines={1}>
                  {me ? `${m.name} (${t('আপনি')})` : m.name}
                </Txt>
                <Txt size={14} color={colors.text2}>
                  {roleLabel}
                </Txt>
              </View>
              {owner && !me && m.role !== 'owner' ? (
                <Pressable
                  onPress={() => setRole.mutate({ userId: m.userId, role: m.role === 'leader' ? 'member' : 'leader' })}
                  disabled={setRole.isPending}
                  accessibilityRole="button"
                  style={({ pressed }) => ({ height: 36, paddingHorizontal: 12, borderRadius: 12, backgroundColor: m.role === 'leader' ? colors.paper : themed('#EEF7C9', '#2A3A1C'), justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}
                >
                  <Txt color={(m.role === 'leader' ? colors.text : colors.ink)} size={13.5} weight={700}>
                    {m.role === 'leader' ? t('সদস্য করুন') : t('সহকারী করুন')}
                  </Txt>
                </Pressable>
              ) : null}
            </View>
          );
        })}
        <PhoneRow g={g} />
      </View>

      {compose ? <Composer key={compose} kind={compose} tripId={g.id} onClose={() => setCompose(null)} /> : null}
    </View>
  );
}
