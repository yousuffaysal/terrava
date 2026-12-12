/** Web build: the same passport page in an iframe (react-native-webview is native only). */
import { createElement, useEffect, useRef, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { PassportData } from './data';
import { PASSPORT_HTML } from './passportHtml';

type Props = {
  data: PassportData;
  view: 'cover' | 'book';
  top?: number;
  style?: StyleProp<ViewStyle>;
  onUV?: (on: boolean) => void;
  labels: { saved: string; failed: string; permission: string; title: string };
};

const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

export function PassportWebView({ data, view, top = 0, style, onUV }: Props) {
  const ref = useRef<HTMLIFrameElement>(null);
  const payload = json({ ...data, view, top });
  const [first] = useState(payload);
  const [doc] = useState(() => PASSPORT_HTML.replace('<head>', `<head><script>window.__PASSPORT=${first};</script>`));

  useEffect(() => {
    const w = ref.current?.contentWindow as (Window & { __setPassport?: (d: unknown) => void }) | null | undefined;
    if (payload !== first) w?.__setPassport?.(JSON.parse(payload));
  }, [payload, first]);

  useEffect(() => {
    if (!onUV) return;
    const fn = (e: MessageEvent) => {
      if (e.source === ref.current?.contentWindow && e.data?.type === 'uv') onUV(!!e.data.on);
    };
    window.addEventListener('message', fn);
    return () => window.removeEventListener('message', fn);
  }, [onUV]);

  return (
    <View style={style} pointerEvents={view === 'cover' ? 'none' : 'auto'}>
      {createElement('iframe', { ref, srcDoc: doc, title: 'passport', style: { border: 0, width: '100%', height: '100%', background: 'transparent' } })}
    </View>
  );
}
