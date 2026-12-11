/**
 * S14 Profile, first pass: account + saved places ("যেতে চাই").
 * TODO: travel passport (districts), badges, streak, share cards.
 */
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Languages, LogIn, LogOut, SlidersHorizontal } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { DestinationRow } from '@/components/DestinationRow';
import { Pad, TabScreen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { Avatar, Card } from '@/components/ui';
import { toBanglaDigits, useLangStore, useT } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { signOut, useSession } from '@/services/auth';
import { useDestinations } from '@/services/destinations';
import { useSavedIds } from '@/services/saved';
import { colors, radius } from '@/theme/tokens';

function useProfile() {
  const session = useSession();
  return useQuery({
    queryKey: ['profile', session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('display_name, created_at').eq('id', session!.user.id).single();
      if (error) throw error;
      return data;
    },
  });
}

export default function Profile() {
  const { t, lang } = useT();
  const toggleLang = useLangStore((s) => s.toggle);
  const session = useSession();
  const profile = useProfile();
  const saved = useSavedIds();
  const { data } = useDestinations();
  const savedPlaces = (data?.items ?? []).filter((d) => d.id && saved.data?.has(d.id));

  return (
    <TabScreen>
      <Pad gap={18}>
        <Txt size={34} weight={800}>
          {t('প্রোফাইল')}
        </Txt>

        {session ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar id="av-1" diameter={64} ring={colors.lime} />
            <View style={{ flex: 1 }}>
              <Txt size={20} weight={800} numberOfLines={1}>
                {profile.data?.display_name ?? '…'}
              </Txt>
              <Txt size={13} color={colors.text3} numberOfLines={1}>
                {session.user.email}
              </Txt>
              {profile.data ? (
                <Txt size={13} color={colors.text3}>
                  {lang === 'bn'
                    ? `${toBanglaDigits(String(new Date(profile.data.created_at).getFullYear()))} থেকে ভ্রমণ করছেন`
                    : `Travelling since ${new Date(profile.data.created_at).getFullYear()}`}
                </Txt>
              ) : null}
            </View>
          </Card>
        ) : (
          <Card style={{ gap: 12 }}>
            <Txt size={18} weight={800}>
              {t('আপনার ভ্রমণ এক জায়গায়')}
            </Txt>
            <Txt size={14} color={colors.text2}>
              {t('সাইন ইন করলে পছন্দের জায়গা সেভ, ট্রিপ প্ল্যান আর গ্রুপে যোগ দিতে পারবেন।')}
            </Txt>
            <Pressable
              onPress={() => router.push('/sign-in')}
              accessibilityRole="button"
              style={{
                height: 54,
                borderRadius: radius.pill,
                backgroundColor: colors.ink,
                flexDirection: 'row',
                gap: 8,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <LogIn size={20} color={colors.lime} />
              <Txt size={16} weight={700} color={colors.lime}>
                {t('সাইন ইন করুন')}
              </Txt>
            </Pressable>
          </Card>
        )}

        {session ? (
          <View style={{ gap: 12 }}>
            <Txt size={22} weight={700}>
              {t('যেতে চাই')}
            </Txt>
            {savedPlaces.length ? (
              savedPlaces.map((d) => <DestinationRow key={d.slug} d={d} />)
            ) : (
              <Txt size={14} color={colors.text3}>
                {t('গন্তব্যের ♡ চাপলে এখানে জমা হবে।')}
              </Txt>
            )}
          </View>
        ) : null}

        <View style={{ gap: 10 }}>
          <Row icon={SlidersHorizontal} label={t('ভ্রমণের পছন্দ বদলান')} onPress={() => router.push('/preferences')} />
          <Row icon={Languages} label={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'} onPress={toggleLang} />
          {session ? <Row icon={LogOut} label={t('সাইন আউট')} onPress={() => signOut()} danger /> : null}
        </View>
      </Pad>
    </TabScreen>
  );
}

function Row({ icon: Icon, label, onPress, danger }: { icon: typeof LogOut; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 18,
        borderRadius: radius.lg,
        backgroundColor: colors.white,
        borderWidth: 2,
        borderColor: colors.border,
      }}
    >
      <Icon size={20} color={danger ? colors.red : colors.ink} />
      <Txt size={16} weight={600} color={danger ? colors.red : colors.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}
