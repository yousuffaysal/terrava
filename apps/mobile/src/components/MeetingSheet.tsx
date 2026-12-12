/** Leader sheet for announcing a meeting point (place, time, pin at the leader's position). */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clock, RoundButton } from '@/components/group';
import { CloseIcon, FlagIcon, LocateIcon } from '@/components/icons';
import { Txt } from '@/components/Txt';
import { Button3D } from '@/components/ui';
import { formatNumber, useT } from '@/i18n';
import { useSendMessage } from '@/services/groups';
import { distanceKm } from '@/services/destinations';
import { refreshLocation, useLocationStore } from '@/services/location';
import { uiFont } from '@/theme/fonts';
import { colors } from '@/theme/tokens';

export function MeetingSheet({ tripId, fallback, onClose }: { tripId: string; fallback: { lat: number; lng: number } | null; onClose: () => void }) {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const send = useSendMessage(tripId);
  const loc = useLocationStore();
  const [place, setPlace] = useState('');
  const [mins, setMins] = useState(60);
  const [opened] = useState(() => Date.now());
  const at = new Date(opened + mins * 60_000);
  at.setMinutes(Math.round(at.getMinutes() / 5) * 5, 0, 0);
  // The leader's GPS is the meeting point only when they are already near the destination;
  // announcing from Dhaka for a place 300 km away pins the destination instead.
  const gps = loc.status === 'granted' ? loc.coords : null;
  const here = gps && (!fallback || distanceKm(gps, fallback) <= 25) ? gps : fallback;

  useEffect(() => {
    void refreshLocation();
  }, []);

  async function submit() {
    try {
      await send.mutateAsync({ kind: 'meeting', meetingPlace: place.trim(), meetingAt: at.toISOString(), meetingLat: here?.lat, meetingLng: here?.lng });
      onClose();
    } catch {
      Alert.alert(t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।'));
    }
  }

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt size={22} weight={700} style={{ flex: 1 }}>
            {t('মিটিং পয়েন্ট দিন')}
          </Txt>
          <RoundButton icon={CloseIcon} label={t('বন্ধ করুন')} onPress={onClose} />
        </View>
        <TextInput
          value={place}
          onChangeText={setPlace}
          autoFocus
          maxLength={120}
          placeholder={t('জায়গার নাম, যেমন: রুইলুই হেলিপ্যাড')}
          placeholderTextColor={colors.text5}
          style={{ fontSize: 17, fontFamily: uiFont(lang, 600), color: colors.text, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12 }}
        />
        <Txt size={15} weight={600} color={colors.text2}>
          {t('কখন')}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[15, 30, 60, 120, 240].map((m) => (
            <Pressable
              key={m}
              onPress={() => setMins(m)}
              accessibilityRole="radio"
              accessibilityState={{ selected: mins === m }}
              style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', backgroundColor: mins === m ? colors.ink : colors.surface, borderWidth: 2, borderColor: mins === m ? colors.ink : colors.border }}
            >
              <Txt size={15} weight={700} color={mins === m ? colors.lime : colors.text}>
                {m < 60 ? (lang === 'bn' ? `${formatNumber(m, lang)} মিনিট পর` : `in ${m} min`) : lang === 'bn' ? `${formatNumber(m / 60, lang)} ঘণ্টা পর` : `in ${m / 60} h`}
              </Txt>
            </Pressable>
          ))}
        </View>
        <Txt size={16} weight={700}>
          {clock(at.toISOString(), lang)}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 18, borderWidth: 2, borderColor: colors.border, padding: 12 }}>
          <LocateIcon size={22} color={colors.teal} />
          <Txt size={14.5} color={colors.text2} style={{ flex: 1 }}>
            {loc.status === 'granted' ? t('ম্যাপে পিন বসবে আপনার বর্তমান অবস্থানে') : t('লোকেশন বন্ধ: পিন বসবে গন্তব্যের কেন্দ্রে')}
          </Txt>
        </View>
        <Button3D
          label={t('সবাইকে জানান')}
          icon={FlagIcon}
          onPress={submit}
          disabled={place.trim().length < 2 || send.isPending}
          busy={send.isPending ? <ActivityIndicator color={colors.limeBright} /> : undefined}
        />
      </ScrollView>
    </Modal>
  );
}
