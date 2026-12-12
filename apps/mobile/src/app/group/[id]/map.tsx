/**
 * S17 group live map, as in `TERRAVA App v3.dc.html`: members on a real map,
 * the meeting point with its radius, an alert when someone drifts away from the
 * group, and who is sharing. Sharing is opt-in per member and the database only
 * accepts it from the day before the trip to the day after it ends.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Animated, Easing, Linking, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clock, distLabel } from '@/components/group';
import { MeetingSheet } from '@/components/MeetingSheet';
import { longDate } from '@/components/home';
import { BackIcon, FlagIcon, LocateIcon, PhoneIcon, WarnIcon } from '@/components/icons';
import { TileMap, type MapPoint } from '@/components/TileMap';
import { Txt } from '@/components/Txt';
import { Avatar, Button3D } from '@/components/ui';
import { formatNumber, timeAgo, useT } from '@/i18n';
import { useSession } from '@/services/auth';
import {
  isLeader,
  metres,
  startSharing,
  stopSharing,
  useGroup,
  useIsSharing,
  useMemberLocations,
  useMessages,
  type Member,
} from '@/services/groups';
import { addDays } from '@/services/starterPlan';
import { colors, themed } from '@/theme/tokens';

const DRIFT_M = 500;
const ARRIVED_M = 300;
const SHEET = 356;

function Pulse({ size }: { size: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.lime,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.9] }) }],
      }}
    />
  );
}

export default function GroupMap() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  const session = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = useGroup(id);
  const locs = useMemberLocations(id);
  const messages = useMessages(id);
  const sharing = useIsSharing(id);
  const [busy, setBusy] = useState(false);
  const [meetingSheet, setMeetingSheet] = useState(false);
  const uid = session?.user.id;
  const g = group.data;

  const byUser = new Map((locs.data ?? []).map((l) => [l.userId, l]));
  const meeting = [...(messages.data ?? [])].reverse().find((m) => m.kind === 'meeting');
  const meetAt = meeting?.meetingLat != null && meeting.meetingLng != null ? { lat: meeting.meetingLat, lng: meeting.meetingLng } : null;

  // Group centre: the meeting point if there is one, else the median of everyone sharing.
  const shared = locs.data ?? [];
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const centre = meetAt ?? (shared.length >= 2 ? { lat: median(shared.map((l) => l.lat)), lng: median(shared.map((l) => l.lng)) } : null);
  const away = (m: Member) => {
    const l = byUser.get(m.userId);
    return l && centre ? metres(l, centre) : 0;
  };
  const drifted = (g?.members ?? []).filter((m) => m.userId !== uid && away(m) > DRIFT_M).sort((a, b) => away(b) - away(a));
  const arrived = meetAt ? shared.filter((l) => metres(l, meetAt) <= ARRIVED_M).length : 0;

  const points: MapPoint[] = [
    ...(meetAt ? [{ key: 'meeting', ...meetAt }] : []),
    ...(g?.members ?? []).flatMap((m) => {
      const l = byUser.get(m.userId);
      return l ? [{ key: m.userId, lat: l.lat, lng: l.lng }] : [];
    }),
  ];
  const fallback = g?.destination?.lat != null && g.destination.lng != null ? { lat: g.destination.lat, lng: g.destination.lng } : null;

  async function toggle() {
    if (!uid || !id) return;
    setBusy(true);
    if (sharing) {
      await stopSharing(id, uid);
      void locs.refetch();
    } else {
      const r = await startSharing(id, uid);
      if (r === 'denied') Alert.alert(t('লোকেশনের অনুমতি দরকার'), t('সেটিংস থেকে TERRAVA-কে লোকেশন ব্যবহারের অনুমতি দিন।'));
      else if (r === 'window') Alert.alert(t('এখন শেয়ার করা যাবে না'), t('ট্যুর শুরুর আগের দিন থেকে শেষের পরের দিন পর্যন্ত লোকেশন শেয়ার করা যায়।'));
      else if (r === 'error') Alert.alert(t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।'));
      void locs.refetch();
    }
    setBusy(false);
  }

  const mapH = screenH - SHEET + 34;

  return (
    <View style={{ flex: 1, backgroundColor: themed('#DCE4D2', '#1F3A30') }}>
      <TileMap
        points={points}
        height={mapH}
        radius={0}
        maxZoom={16}
        center={points.length ? undefined : (fallback ?? undefined)}
        zoom={points.length ? undefined : 12}
        layer={(toXY, ppm) => {
          if (!meetAt) return null;
          const c = toXY(meetAt.lat, meetAt.lng);
          const r = Math.max(40, Math.min(220, ARRIVED_M * ppm));
          return <View pointerEvents="none" style={{ position: 'absolute', left: c.x - r, top: c.y - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 2.5, borderStyle: 'dashed', borderColor: colors.ink, backgroundColor: 'rgba(205,232,74,0.16)' }} />;
        }}
        renderPoint={(p, x, y) => {
          if (p.key === 'meeting')
            return (
              <View pointerEvents="none" style={{ position: 'absolute', left: x - 25, top: y - 65, alignItems: 'center' }}>
                <View style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: colors.teal, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <FlagIcon size={24} color={colors.limeBright} strokeWidth={2.3} />
                </View>
                <View style={{ width: 3, height: 12, backgroundColor: colors.ink }} />
              </View>
            );
          const m = g?.members.find((x2) => x2.userId === p.key);
          if (!m) return null;
          const me = m.userId === uid;
          const far = !me && away(m) > DRIFT_M;
          return (
            <View pointerEvents="none" style={{ position: 'absolute', left: x - 60, top: y - 22, width: 120, alignItems: 'center', gap: 4 }}>
              <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                {me ? <Pulse size={56} /> : null}
                <Avatar id={m.avatar} diameter={me ? 44 : 40} ring={me ? colors.lime : far ? colors.red : colors.white} />
              </View>
              {far ? (
                <View style={{ backgroundColor: colors.red, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 2 }}>
                  <Txt size={13} weight={600} color={colors.white} numberOfLines={1}>
                    {`${m.name.split(' ')[0]} · ${distLabel(away(m), lang)} ${t('দূরে')}`}
                  </Txt>
                </View>
              ) : null}
            </View>
          );
        }}
      />

      <View style={{ position: 'absolute', left: 20, right: 20, top: insets.top + 8, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('ফিরে যান')}
          style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 4, transform: [{ scale: pressed ? 0.92 : 1 }] })}
        >
          <BackIcon size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1, height: 48, borderRadius: 16, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: shared.length ? '#1E9E55' : colors.text5 }} />
          <Txt size={15.5} weight={600} numberOfLines={1} style={{ flex: 1 }}>
            {g
              ? lang === 'bn'
                ? `${formatNumber(g.members.length, lang)} জনের ${formatNumber(shared.length, lang)} জন শেয়ার করছেন`
                : `${shared.length} of ${g.members.length} sharing`
              : '…'}
          </Txt>
        </View>
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: SHEET, backgroundColor: colors.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 30, shadowOffset: { width: 0, height: -10 }, elevation: 12 }}>
        <View style={{ width: 44, height: 5, borderRadius: 9, backgroundColor: themed('#D3D0C6', '#2C4740'), alignSelf: 'center', marginTop: 12 }} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 20, gap: 12 }}>
          {drifted[0] ? (
            <View style={{ backgroundColor: themed('#FFE6E2', '#3A1C20'), borderWidth: 2, borderBottomWidth: 5, borderColor: themed('#F5BDB4', '#5A2A2A'), borderRadius: 22, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' }}>
                <WarnIcon size={22} color={colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt size={16.5} weight={700} color={themed('#5C1416', '#FF9EA1')}>
                  {`${drifted[0].name.split(' ')[0]} ${t('দল থেকে')} ${distLabel(away(drifted[0]), lang)} ${t('দূরে')}`}
                </Txt>
                <Txt size={14} color={themed('#7A2A26', '#FF9EA1')}>
                  {`${t('শেষ আপডেট')} ${timeAgo(byUser.get(drifted[0].userId)!.updatedAt, lang)}`}
                </Txt>
              </View>
              {drifted[0].phone ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:${drifted[0].phone}`)}
                  accessibilityRole="button"
                  accessibilityLabel={t('কল করুন')}
                  style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }] })}
                >
                  <PhoneIcon size={20} color={colors.white} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {meeting ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
                <FlagIcon size={21} color={colors.ink} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt size={16.5} weight={700} numberOfLines={1}>
                  {`${t('মিটিং পয়েন্ট')}: ${meeting.meetingPlace}`}
                </Txt>
                <Txt size={14} color={colors.text2}>
                  {[meeting.meetingAt ? clock(meeting.meetingAt, lang) : null, meetAt ? (lang === 'bn' ? `${formatNumber(arrived, lang)} জন পৌঁছেছেন` : `${arrived} arrived`) : null].filter(Boolean).join(' · ')}
                </Txt>
              </View>
              {g && isLeader(g) ? (
                <Pressable onPress={() => setMeetingSheet(true)} accessibilityRole="button" hitSlop={8}>
                  <Txt size={14.5} weight={700} color={colors.teal}>
                    {t('বদলান')}
                  </Txt>
                </Pressable>
              ) : null}
            </View>
          ) : g && isLeader(g) ? (
            <Button3D label={t('মিটিং পয়েন্ট দিন')} icon={FlagIcon} tone="lime" height={50} fontSize={16.5} onPress={() => setMeetingSheet(true)} />
          ) : null}

          <Button3D
            label={sharing ? t('লোকেশন শেয়ার বন্ধ করুন') : t('আমার লোকেশন শেয়ার করুন')}
            icon={LocateIcon}
            tone={sharing ? 'white' : 'teal'}
            height={50}
            fontSize={16.5}
            disabled={busy || !uid}
            onPress={toggle}
          />

          {(g?.members ?? [])
            .filter((m) => byUser.has(m.userId))
            .sort((a, b) => byUser.get(b.userId)!.updatedAt.localeCompare(byUser.get(a.userId)!.updatedAt))
            .map((m) => (
              <View key={m.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatar id={m.avatar} diameter={40} ring={colors.white} />
                <Txt size={16.5} weight={600} numberOfLines={1} style={{ flex: 1 }}>
                  {m.userId === uid ? `${m.name.split(' ')[0]} (${t('আপনি')})` : m.name.split(' ')[0]}
                </Txt>
                <Txt size={14.5} color={colors.text2}>
                  {timeAgo(byUser.get(m.userId)!.updatedAt, lang)}
                </Txt>
              </View>
            ))}

          <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
            <Txt size={14} color={colors.text2}>
              {g?.endDate
                ? lang === 'bn'
                  ? `সবার সম্মতিতে শুধু ট্যুর চলাকালীন শেয়ার হয়। ${longDate(addDays(g.endDate, 1), lang)} রাতে নিজে থেকে বন্ধ হবে।`
                  : `Shared only during the trip, with everyone’s consent. It stops by itself on the night of ${longDate(addDays(g.endDate, 1), lang)}.`
                : t('সবার সম্মতিতে শুধু ট্যুর চলাকালীন শেয়ার হয়।')}
            </Txt>
          </View>
        </ScrollView>
      </View>

      {meetingSheet && id ? <MeetingSheet tripId={id} fallback={fallback} onClose={() => setMeetingSheet(false)} /> : null}
    </View>
  );
}
