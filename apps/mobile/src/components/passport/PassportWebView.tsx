/**
 * The handoff passport (passport-web/PassportBook.dc.html) running in a
 * WebView, fed with this traveller's data. `view="cover"` draws only the
 * closed cover for the profile card; `view="book"` is the full turnable book
 * with UV light and "save as image".
 */
import { File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, type StyleProp, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import type { PassportData } from './data';
import { PASSPORT_HTML } from './passportHtml';

type Props = {
  data: PassportData;
  view: 'cover' | 'book';
  /** Space the native header covers at the top of the book view. */
  top?: number;
  style?: StyleProp<ViewStyle>;
  onUV?: (on: boolean) => void;
  labels: { saved: string; failed: string; permission: string; title: string };
};

const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

export function PassportWebView({ data, view, top = 0, style, onUV, labels }: Props) {
  const ref = useRef<ComponentRef<typeof WebView>>(null);
  const ready = useRef(false);
  const payload = json({ ...data, view, top });
  const [first] = useState(payload);

  useEffect(() => {
    if (ready.current && payload !== first) ref.current?.injectJavaScript(`window.__setPassport && window.__setPassport(${payload});true;`);
  }, [payload, first]);

  async function save(name: string, dataUrl: string) {
    try {
      const file = new File(Paths.cache, name);
      if (file.exists) file.delete();
      file.create();
      file.write(dataUrl.replace(/^data:[^,]+,/, ''), { encoding: 'base64' });
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (perm.granted) {
        await MediaLibrary.Asset.create(file.uri);
        Alert.alert(labels.title, labels.saved);
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: labels.title });
      } else {
        Alert.alert(labels.title, labels.permission);
      }
    } catch {
      Alert.alert(labels.title, labels.failed);
    }
  }

  function onMessage(e: WebViewMessageEvent) {
    let m: { type?: string; on?: boolean; name?: string; data?: string };
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === 'ready') ready.current = true;
    else if (m.type === 'uv') onUV?.(!!m.on);
    else if (m.type === 'save' && m.data) void save(m.name ?? 'terrava-passport.jpg', m.data);
  }

  return (
    <WebView
      ref={ref}
      source={{ html: PASSPORT_HTML, baseUrl: 'https://terrava.app/' }}
      originWhitelist={['*']}
      injectedJavaScriptBeforeContentLoaded={`window.__PASSPORT=${first};true;`}
      onMessage={onMessage}
      style={[{ backgroundColor: 'transparent' }, style]}
      containerStyle={{ backgroundColor: 'transparent' }}
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
    />
  );
}
