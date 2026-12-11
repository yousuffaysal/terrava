import { router } from 'expo-router';
import { Heart } from 'lucide-react-native';

import { useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { useSavedIds, useToggleSaved } from '@/services/saved';
import { colors } from '@/theme/tokens';

import { IconButton } from './ui';

/** Heart toggle. Signed-out users are sent to sign-in; offline/bundled items can't be saved yet. */
export function SaveButton({ destinationId, diameter = 44 }: { destinationId?: string; diameter?: number }) {
  const { t } = useT();
  const session = useSession();
  const saved = useSavedIds();
  const toggle = useToggleSaved();
  const isSaved = !!destinationId && !!saved.data?.has(destinationId);

  return (
    <IconButton
      icon={Heart}
      diameter={diameter}
      label={t(isSaved ? 'সেভ করা হয়েছে' : 'সেভ করুন')}
      iconColor={isSaved ? colors.red : undefined}
      iconFill={isSaved ? colors.red : undefined}
      onPress={() => {
        if (!session) return router.push('/sign-in');
        if (!destinationId) return;
        toggle.mutate({ destinationId, saved: isSaved });
      }}
    />
  );
}
