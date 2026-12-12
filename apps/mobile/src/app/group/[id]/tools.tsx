/**
 * S20 group tools, as in `TERRAVA App v3.dc.html`: roll call (who hasn't come),
 * optional shared expenses (equal split, who owes whom, "paid" records), the AI
 * summary of what the group decided, the shared album and the trip archive.
 */
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconDot, PageHeader, RoundButton } from '@/components/group';
import { AlbumIcon, ArchiveIcon, ChevronDownIcon, CloseIcon, PlusIcon, RollIcon, SparkleIcon, WalletIcon, WarnIcon } from '@/components/icons';
import { Txt } from '@/components/Txt';
import { Avatar, Button3D } from '@/components/ui';
import { formatNumber, timeAgo, toLatinDigits, useT, type Lang } from '@/i18n';
import { useSession } from '@/services/auth';
import {
  balances,
  isLeader,
  useAddExpense,
  useAlbum,
  useArchiveGroup,
  useCloseRoll,
  useExpenses,
  useGroup,
  useGroupSummary,
  useMark,
  useRecordPayment,
  useRefreshSummary,
  useRollCalls,
  useStartRoll,
  type Group,
} from '@/services/groups';
import { uiFont } from '@/theme/fonts';
import { colors, themed } from '@/theme/tokens';

const taka = (n: number, lang: Lang) => `৳${formatNumber(Math.round(n), lang)}`;
const card = () => ({ backgroundColor: colors.surface, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, padding: 16 } as const);

function RollCard({ g }: { g: Group }) {
  const { t, lang } = useT();
  const session = useSession();
  const rolls = useRollCalls(g.id);
  const mark = useMark(g.id);
  const start = useStartRoll(g.id);
  const close = useCloseRoll(g.id);
  const [picking, setPicking] = useState(false);
  const leader = isLeader(g);
  const roll = (rolls.data ?? []).find((r) => r.kind === 'roll');
  const open = roll && !roll.closedAt;
  const here = new Set(roll?.marked ?? []);
  const missing = g.members.filter((m) => !here.has(m.userId));
  const n = (v: number) => formatNumber(v, lang);
  const presets = [t('বাসে ওঠার হাজিরা'), t('হোটেল থেকে বের হওয়া'), t('স্পটে পৌঁছানো'), t('ফেরার পথে')];

  return (
    <View style={[card(), { gap: 12 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={18} weight={700}>
            {roll?.label ?? t('হাজিরা')}
          </Txt>
          <Txt size={14.5} color={colors.text2}>
            {!roll ? t('লিডার হাজিরা শুরু করলে এখানে দেখাবে') : open ? `${timeAgo(roll.createdAt, lang)} · ${t('এখন চলছে')}` : t('শেষ হয়েছে')}
          </Txt>
        </View>
        {roll ? (
          <Txt size={26} weight={800} style={{ lineHeight: 30 }}>
            {n(here.size)}
            <Txt size={16} weight={600} color={colors.text2}>
              /{n(g.members.length)}
            </Txt>
          </Txt>
        ) : null}
      </View>

      {roll ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {g.members.map((m) => {
            const present = here.has(m.userId);
            const self = m.userId === session?.user.id;
            const can = open && (self || leader);
            return (
              <Pressable
                key={m.userId}
                disabled={!can || mark.isPending}
                onPress={() => mark.mutate({ rollId: roll.id, userId: m.userId, on: present })}
                accessibilityRole="checkbox"
                accessibilityLabel={m.name}
                accessibilityState={{ checked: present }}
                style={{ opacity: present ? 1 : 0.45 }}
              >
                <Avatar id={m.avatar} diameter={34} ring={present ? colors.white : colors.red} />
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {roll && missing.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <WarnIcon size={18} color="#A92F33" />
          <Txt size={15} weight={600} color="#A92F33" style={{ flex: 1 }} numberOfLines={2}>
            {lang === 'bn'
              ? `${missing.slice(0, 3).map((m) => m.name.split(' ')[0]).join(' ও ')}${missing.length > 3 ? ` সহ ${n(missing.length)} জন` : ''} এখনো আসেননি`
              : `${missing.slice(0, 3).map((m) => m.name.split(' ')[0]).join(', ')}${missing.length > 3 ? ` and ${missing.length - 3} more` : ''} not here yet`}
          </Txt>
        </View>
      ) : null}

      {open && !leader && session && !here.has(session.user.id) ? (
        <Button3D label={t('আমি এসেছি')} height={50} fontSize={17} onPress={() => mark.mutate({ rollId: roll.id, on: false })} />
      ) : null}

      {leader ? (
        picking ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {presets.map((p) => (
              <Pressable
                key={p}
                onPress={() => {
                  setPicking(false);
                  start.mutate({ kind: 'roll', label: p });
                }}
                accessibilityRole="button"
                style={{ height: 42, paddingHorizontal: 14, borderRadius: 21, justifyContent: 'center', backgroundColor: colors.paper, borderWidth: 2, borderColor: colors.border }}
              >
                <Txt size={15} weight={600}>
                  {p}
                </Txt>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button3D label={t('নতুন হাজিরা')} icon={RollIcon} tone="teal" height={48} fontSize={16} style={{ flex: 1 }} disabled={start.isPending} onPress={() => setPicking(true)} />
            {open ? <Button3D label={t('শেষ করুন')} tone="white" height={48} fontSize={16} style={{ flex: 1 }} disabled={close.isPending} onPress={() => close.mutate(roll.id)} /> : null}
          </View>
        )
      ) : null}
    </View>
  );
}

function ExpenseCard({ g, startOpen }: { g: Group; startOpen: boolean }) {
  const { t, lang } = useT();
  const session = useSession();
  const uid = session?.user.id;
  const ex = useExpenses(g.id);
  const add = useAddExpense(g.id);
  const pay = useRecordPayment(g.id);
  const [open, setOpen] = useState(startOpen);
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const { total, share, bal } = balances(g.members, ex.data?.expenses ?? [], ex.data?.settlements ?? []);
  const owing = g.members.filter((m) => (bal.get(m.userId) ?? 0) < -1);
  const name = (id: string) => g.members.find((m) => m.userId === id)?.name.split(' ')[0] ?? '?';
  const amt = Number(toLatinDigits(amount).replace(/[^0-9.]/g, ''));
  const myBal = uid ? (bal.get(uid) ?? 0) : 0;

  async function submit() {
    try {
      await add.mutateAsync({ label, amount: amt });
      setLabel('');
      setAmount('');
    } catch {
      Alert.alert(t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।'));
    }
  }

  const input = { height: 50, fontSize: 16.5, fontFamily: uiFont(lang, 500), color: colors.text, backgroundColor: colors.paper, borderWidth: 2, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 14 } as const;

  return (
    <View style={[card(), { gap: 12 }]}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <IconDot icon={WalletIcon} bg={themed('#F6E7CF', '#33280F')} size={48} />
        <View style={{ flex: 1 }}>
          <Txt size={14.5} color={colors.text2}>
            {t('মোট খরচ · ঐচ্ছিক')}
          </Txt>
          <Txt size={22} weight={700}>
            {taka(total, lang)}
          </Txt>
          <Txt size={14.5} color={colors.text2}>
            {lang === 'bn'
              ? `জনপ্রতি ${taka(share, lang)} · ${formatNumber(owing.length, lang)} জনের বাকি`
              : `${taka(share, lang)} each · ${owing.length} still owe`}
          </Txt>
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <ChevronDownIcon size={22} color={colors.text3} />
        </View>
      </Pressable>

      {open ? (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput value={label} onChangeText={setLabel} maxLength={120} placeholder={t('কীসের খরচ')} placeholderTextColor={colors.text5} style={[input, { flex: 1.4 }]} />
            <TextInput value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="৳" placeholderTextColor={colors.text5} style={[input, { flex: 1 }]} />
          </View>
          <Button3D
            label={t('আমি দিয়েছি, যোগ করুন')}
            icon={PlusIcon}
            tone="ink"
            height={48}
            fontSize={16}
            disabled={label.trim().length < 2 || !(amt > 0) || add.isPending}
            busy={add.isPending ? <ActivityIndicator color={colors.white} /> : undefined}
            onPress={submit}
          />

          {(ex.data?.expenses ?? []).slice(0, 8).map((e) => (
            <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Txt size={15.5} weight={600} numberOfLines={1}>
                  {e.label}
                </Txt>
                <Txt size={13.5} color={colors.text3}>
                  {`${name(e.paidBy)} · ${timeAgo(e.createdAt, lang)}`}
                </Txt>
              </View>
              <Txt size={15.5} weight={700}>
                {taka(e.amount, lang)}
              </Txt>
            </View>
          ))}

          {total > 0 ? (
            <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 8 }}>
              <Txt size={15} weight={700}>
                {myBal < -1
                  ? lang === 'bn'
                    ? `আপনার বাকি ${taka(-myBal, lang)}`
                    : `You owe ${taka(-myBal, lang)}`
                  : myBal > 1
                    ? lang === 'bn'
                      ? `আপনি পাবেন ${taka(myBal, lang)}`
                      : `You get back ${taka(myBal, lang)}`
                    : t('আপনার হিসাব মিলে গেছে')}
              </Txt>
              {myBal > 1
                ? owing.map((m) => {
                    const due = Math.min(-(bal.get(m.userId) ?? 0), myBal);
                    return (
                      <View key={m.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Avatar id={m.avatar} diameter={30} ring={colors.white} />
                        <Txt size={15} style={{ flex: 1 }} numberOfLines={1}>
                          {`${m.name.split(' ')[0]} · ${taka(due, lang)}`}
                        </Txt>
                        <Pressable
                          onPress={() =>
                            Alert.alert(t('টাকা পেয়েছেন?'), `${m.name.split(' ')[0]} · ${taka(due, lang)}`, [
                              { text: t('না'), style: 'cancel' },
                              { text: t('হ্যাঁ, পেয়েছি'), onPress: () => pay.mutate({ from: m.userId, amount: Math.round(due) }) },
                            ])
                          }
                          accessibilityRole="button"
                          style={({ pressed }) => ({ height: 34, paddingHorizontal: 12, borderRadius: 12, backgroundColor: themed('#DDF2E3', '#11301F'), justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}
                        >
                          <Txt color={colors.ink} size={13.5} weight={700}>
                            {t('পেয়েছি')}
                          </Txt>
                        </Pressable>
                      </View>
                    );
                  })
                : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function SummaryCard({ g }: { g: Group }) {
  const { t, lang } = useT();
  const summary = useGroupSummary(g.id);
  const refresh = useRefreshSummary(g.id);
  const bullets = summary.data?.bullets ?? [];

  async function run() {
    try {
      await refresh.mutateAsync(lang);
    } catch (e) {
      const status = (e as { context?: { status?: number } }).context?.status;
      Alert.alert(status === 429 ? t('আজকের AI সারাংশের সীমা শেষ। কাল আবার চেষ্টা করুন।') : t('AI এখন সাড়া দিচ্ছে না। একটু পরে চেষ্টা করুন।'));
    }
  }

  return (
    <View style={{ backgroundColor: colors.ink, borderRadius: 26, borderBottomWidth: 6, borderBottomColor: '#000000', paddingVertical: 16, paddingHorizontal: 18, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
          <SparkleIcon size={20} color={colors.ink} />
        </View>
        <Txt size={17} weight={700} color={colors.white} numberOfLines={1} style={{ flex: 1 }}>
          {t('আলোচনার AI সারাংশ')}
        </Txt>
        <Pressable onPress={run} disabled={refresh.isPending} accessibilityRole="button" hitSlop={8}>
          {refresh.isPending ? (
            <ActivityIndicator color={colors.lime} />
          ) : (
            <Txt size={14.5} weight={700} color={colors.lime}>
              {bullets.length ? t('হালনাগাদ') : t('তৈরি করুন')}
            </Txt>
          )}
        </Pressable>
      </View>
      {bullets.length ? (
        bullets.map((b, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lime, marginTop: 10 }} />
            <Txt size={16} color="#E2E3E5" style={{ flex: 1 }}>
              {b}
            </Txt>
          </View>
        ))
      ) : (
        <Txt size={15} color={colors.text5}>
          {t('চ্যাট আর ভোট থেকে AI জানাবে দল কী ঠিক করেছে।')}
        </Txt>
      )}
      {summary.data ? (
        <Txt size={12.5} color={colors.text3}>
          {`${t('হালনাগাদ')} ${timeAgo(summary.data.updatedAt, lang)} · ${t('AI ভুল করতে পারে')}`}
        </Txt>
      ) : null}
    </View>
  );
}

function AlbumSheet({ tripId, onClose }: { tripId: string; onClose: () => void }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const album = useAlbum(tripId);
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 12 }}>
          <Txt size={22} weight={700} style={{ flex: 1 }}>
            {t('শেয়ার্ড অ্যালবাম')}
          </Txt>
          <RoundButton icon={CloseIcon} label={t('বন্ধ করুন')} onPress={onClose} />
        </View>
        {album.isLoading ? (
          <ActivityIndicator color={colors.teal} />
        ) : !album.data?.length ? (
          <Txt size={15.5} color={colors.text3} align="center" style={{ padding: 30 }}>
            {t('চ্যাটে ছবি পাঠালে এখানে জমা হবে।')}
          </Txt>
        ) : (
          <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingHorizontal: 16, paddingBottom: insets.bottom + 20 }}>
            {album.data.map((u) => (
              <Image key={u} source={{ uri: u }} style={{ width: '32.5%', aspectRatio: 1, borderRadius: 10 }} contentFit="cover" transition={200} />
            ))}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

export default function GroupTools() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const group = useGroup(id);
  const album = useAlbum(id);
  const archive = useArchiveGroup(id ?? '');
  const [albumOpen, setAlbumOpen] = useState(false);
  const g = group.data;
  const archived = g?.status === 'completed';

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <PageHeader title={t('গ্রুপ টুলস')} />
      {group.isLoading ? (
        <ActivityIndicator color={colors.teal} style={{ marginTop: 40 }} />
      ) : !g ? (
        <Txt size={16} color={colors.text2} align="center" style={{ marginTop: 40, paddingHorizontal: 30 }}>
          {t('গ্রুপটি পাওয়া যায়নি, অথবা আপনি এর সদস্য নন।')}
        </Txt>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 40, gap: 12 }}>
          {tab === 'expense' ? (
            <>
              <ExpenseCard g={g} startOpen />
              <RollCard g={g} />
            </>
          ) : (
            <>
              <RollCard g={g} />
              <ExpenseCard g={g} startOpen={false} />
            </>
          )}
          <SummaryCard g={g} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={() => setAlbumOpen(true)} accessibilityRole="button" style={({ pressed }) => [card(), { flex: 1, padding: 14, gap: 10, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
              <IconDot icon={AlbumIcon} bg={themed('#DCEEFA', '#10283A')} size={40} />
              <View>
                <Txt size={16.5} weight={700}>
                  {t('শেয়ার্ড অ্যালবাম')}
                </Txt>
                <Txt size={14} color={colors.text2}>
                  {lang === 'bn' ? `${formatNumber(album.data?.length ?? 0, lang)}টি ছবি` : `${album.data?.length ?? 0} photos`}
                </Txt>
              </View>
            </Pressable>
            <Pressable
              disabled={!isLeader(g) || archive.isPending}
              onPress={() =>
                Alert.alert(archived ? t('আর্কাইভ থেকে ফেরাবেন?') : t('ট্রিপ আর্কাইভ করবেন?'), archived ? undefined : t('চ্যাট, ছবি আর খরচের হিসাব সংরক্ষিত থাকবে।'), [
                  { text: t('না'), style: 'cancel' },
                  { text: t('হ্যাঁ'), onPress: () => archive.mutate(!archived) },
                ])
              }
              accessibilityRole="button"
              style={({ pressed }) => [card(), { flex: 1, padding: 14, gap: 10, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
            >
              <IconDot icon={ArchiveIcon} bg={themed('#E9E7E0', '#1C352E')} size={40} />
              <View>
                <Txt size={16.5} weight={700}>
                  {t('ট্রিপ আর্কাইভ')}
                </Txt>
                <Txt size={14} color={colors.text2}>
                  {archived ? t('আর্কাইভ করা হয়েছে') : isLeader(g) ? t('ট্যুর শেষে সংরক্ষণ') : t('লিডার আর্কাইভ করবেন')}
                </Txt>
              </View>
            </Pressable>
          </View>
        </ScrollView>
      )}
      {albumOpen && id ? <AlbumSheet tripId={id} onClose={() => setAlbumOpen(false)} /> : null}
    </View>
  );
}
