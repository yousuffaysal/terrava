/** Landing route for the email sign-in link: terrava://auth-callback?code=… */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Txt } from '@/components/Txt';
import { useT } from '@/i18n';
import { authErrorMessage, completeEmailLink } from '@/services/auth';
import { colors } from '@/theme/tokens';

export default function AuthCallback() {
  const { t } = useT();
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const [error, setError] = useState<string | null>(params.error_description ? 'কোড বা লিংকের মেয়াদ শেষ অথবা ভুল। আবার পাঠান।' : null);

  useEffect(() => {
    if (!params.code) return;
    completeEmailLink(params.code)
      .then(() => router.replace('/profile'))
      .catch((e) => setError(authErrorMessage(e)));
  }, [params.code]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: colors.paper }}>
      {error || !params.code ? (
        <>
          <Txt size={18} weight={700} align="center">
            {t(error ?? 'কোড বা লিংকের মেয়াদ শেষ অথবা ভুল। আবার পাঠান।')}
          </Txt>
          <Pressable onPress={() => router.replace('/sign-in')} accessibilityRole="button" style={{ padding: 12 }}>
            <Txt size={16} weight={700} color={colors.teal}>
              {t('আবার সাইন ইন করুন')}
            </Txt>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.teal} size="large" />
          <Txt size={16}>{t('সাইন ইন হচ্ছে…')}</Txt>
        </>
      )}
    </View>
  );
}
