/** Invite link target (terrava://j/CODE, terrava.app/j/CODE): joins the group, then opens its hub. */
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Txt } from '@/components/Txt';
import { Button3D } from '@/components/ui';
import { useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { useJoinGroup } from '@/services/groups';
import { colors } from '@/theme/tokens';

export default function JoinByLink() {
  const { t } = useT();
  const session = useSession();
  const { code } = useLocalSearchParams<{ code: string }>();
  const join = useJoinGroup();
  const clean = (code ?? '').toUpperCase();
  const valid = /^[A-Z]{3}[0-9]{4}$/.test(clean);
  const started = useRef(false);

  useEffect(() => {
    if (!session || !valid || started.current) return;
    started.current = true;
    join.mutate(clean, {
      onSuccess: (id) => router.replace({ pathname: '/group/[id]', params: { id } } as unknown as Href),
    });
  }, [session, valid, clean, join]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 18 }}>
      <Txt font="label" size={28} weight={800}>
        {clean}
      </Txt>
      {!session ? (
        <>
          <Txt size={17} align="center">
            {t('গ্রুপে যোগ দিতে আগে সাইন ইন করুন।')}
          </Txt>
          <Button3D label={t('সাইন ইন করুন')} tone="ink" onPress={() => router.push('/sign-in')} style={{ alignSelf: 'stretch' }} />
        </>
      ) : !valid || join.isError ? (
        <>
          <Txt size={17} align="center" color={colors.red}>
            {!valid || (join.error as Error | null)?.message === 'not_found' ? t('এই কোডে কোনো গ্রুপ পাওয়া যায়নি') : t('যোগ দেওয়া গেল না। আবার চেষ্টা করুন।')}
          </Txt>
          <Button3D label={t('ট্রিপে যান')} onPress={() => router.replace({ pathname: '/trips', params: { seg: 'group' } } as unknown as Href)} style={{ alignSelf: 'stretch' }} />
        </>
      ) : (
        <ActivityIndicator color={colors.teal} size="large" />
      )}
    </View>
  );
}
