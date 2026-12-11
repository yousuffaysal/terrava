/**
 * Landing route for the email sign-in link (terrava://auth-callback, or
 * exp://…/--/auth-callback in Expo Go). Accepts ?code=, #access_token= and
 * token_hash= so any Supabase email format signs the traveller in.
 */
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Txt } from '@/components/Txt';
import { Button3D } from '@/components/ui';
import { useT } from '@/i18n';
import { authErrorMessage, completeFromUrl, useSession } from '@/services/auth';
import { colors } from '@/theme/tokens';

export default function AuthCallback() {
  const { t } = useT();
  const url = Linking.useLinkingURL();
  const session = useSession();
  const tried = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url || tried.current === url) return;
    tried.current = url;
    completeFromUrl(url).catch((e) => setError(authErrorMessage(e)));
  }, [url]);

  useEffect(() => {
    if (session) router.replace('/profile');
  }, [session]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 24, backgroundColor: colors.paper }}>
      {error ? (
        <>
          <Txt size={19} weight={700} align="center">
            {t(error)}
          </Txt>
          <Button3D label={t('আবার সাইন ইন করুন')} tone="ink" onPress={() => router.replace('/sign-in')} style={{ alignSelf: 'stretch' }} />
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.teal} size="large" />
          <Txt size={17}>{t('সাইন ইন হচ্ছে…')}</Txt>
        </>
      )}
    </View>
  );
}
