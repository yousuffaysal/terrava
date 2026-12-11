/** S16 group hub as its own screen (after creating or joining a group, or from a link). */
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/group';
import { GroupHub } from '@/components/GroupHub';
import { Txt } from '@/components/Txt';
import { useT } from '@/i18n';
import { useGroup } from '@/services/groups';
import { colors } from '@/theme/tokens';

export default function GroupScreen() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = useGroup(id);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <PageHeader title={t('গ্রুপ হাব')} />
      {group.isLoading ? (
        <ActivityIndicator color={colors.teal} style={{ marginTop: 40 }} />
      ) : !group.data ? (
        <Txt size={16} color={colors.text2} align="center" style={{ marginTop: 40, paddingHorizontal: 30 }}>
          {t('গ্রুপটি পাওয়া যায়নি, অথবা আপনি এর সদস্য নন।')}
        </Txt>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 40 }}>
          <GroupHub g={group.data} />
        </ScrollView>
      )}
    </View>
  );
}
