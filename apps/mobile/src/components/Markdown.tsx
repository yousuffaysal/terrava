/**
 * Small Markdown renderer for assistant replies, in TERRAVA's style:
 * paragraphs, **bold**, *italic*, `### heading`, "- " bullets, "1. " steps
 * (with nested bullets), and "- [ ] " task lists the traveller can tick.
 * No links or images: replies are text from the model, rendered as text.
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { colors } from '@/theme/tokens';

import { CheckIcon } from './icons';
import { Txt } from './Txt';

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'li'; text: string; depth: number }
  | { kind: 'ol'; text: string; n: string; depth: number }
  | { kind: 'task'; text: string; done: boolean; depth: number };

function parse(src: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  for (const raw of src.replace(/\r/g, '').split('\n')) {
    const line = raw.replace(/\s+$/, '');
    const depth = Math.min(2, Math.floor((line.length - line.trimStart().length) / 2));
    const s = line.trim();
    let m: RegExpMatchArray | null;
    if (!s) {
      flush();
    } else if ((m = s.match(/^#{1,4}\s+(.*)$/))) {
      flush();
      out.push({ kind: 'h', text: m[1] });
    } else if ((m = s.match(/^[-*•]\s+\[( |x|X)\]\s+(.*)$/))) {
      flush();
      out.push({ kind: 'task', text: m[2], done: m[1] !== ' ', depth });
    } else if ((m = s.match(/^[-*•]\s+(.*)$/))) {
      flush();
      out.push({ kind: 'li', text: m[1], depth });
    } else if ((m = s.match(/^([0-9০-৯]+)[.)]\s+(.*)$/))) {
      flush();
      out.push({ kind: 'ol', text: m[2], n: m[1], depth });
    } else {
      para.push(s);
    }
  }
  flush();
  return out;
}

/** Inline **bold** / *italic* spans. */
function Inline({ text, size, color, weight = 400 }: { text: string; size: number; color?: string; weight?: 400 | 500 | 600 | 700 | 800 }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).filter(Boolean);
  return (
    <Txt size={size} color={color} weight={weight} style={{ flexShrink: 1 }}>
      {parts.map((p, i) =>
        p.startsWith('**') ? (
          <Txt key={i} size={size} weight={800} color={color}>
            {p.slice(2, -2)}
          </Txt>
        ) : p.startsWith('*') && p.endsWith('*') && p.length > 2 ? (
          <Txt key={i} size={size} color={color} style={{ fontStyle: 'italic' }}>
            {p.slice(1, -1)}
          </Txt>
        ) : (
          p
        ),
      )}
    </Txt>
  );
}

export function Markdown({ text, size = 16.5 }: { text: string; size?: number }) {
  const blocks = parse(text);
  const [ticked, setTicked] = useState<Record<number, boolean>>({});
  return (
    <View style={{ gap: 8 }}>
      {blocks.map((b, i) => {
        const indent = 'depth' in b ? b.depth * 18 : 0;
        if (b.kind === 'h')
          return (
            <View key={i} style={{ marginTop: i ? 4 : 0 }}>
              <Inline text={b.text} size={size + 1.5} weight={800} />
            </View>
          );
        if (b.kind === 'p') return <Inline key={i} text={b.text} size={size} />;
        if (b.kind === 'li')
          return (
            <View key={i} style={{ flexDirection: 'row', gap: 10, paddingLeft: indent }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: b.depth ? colors.text4 : colors.teal, marginTop: size * 0.62 }} />
              <Inline text={b.text} size={size} />
            </View>
          );
        if (b.kind === 'ol')
          return (
            <View key={i} style={{ flexDirection: 'row', gap: 10, paddingLeft: indent, alignItems: 'flex-start' }}>
              <View style={{ minWidth: 26, height: 26, borderRadius: 9, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 1, paddingHorizontal: 5 }}>
                <Txt size={13.5} weight={800} color={colors.lime}>
                  {b.n}
                </Txt>
              </View>
              <Inline text={b.text} size={size} />
            </View>
          );
        const done = ticked[i] ?? b.done;
        return (
          <Pressable
            key={i}
            onPress={() => setTicked((t) => ({ ...t, [i]: !done }))}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done }}
            style={{ flexDirection: 'row', gap: 10, paddingLeft: indent, alignItems: 'flex-start' }}
          >
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 8,
                borderWidth: 2,
                borderColor: done ? colors.teal : colors.borderStrong,
                backgroundColor: done ? colors.teal : colors.surface,
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 1,
              }}
            >
              {done ? <CheckIcon size={15} color={colors.limeBright} strokeWidth={3} /> : null}
            </View>
            <View style={{ flex: 1, opacity: done ? 0.5 : 1 }}>
              <Inline text={b.text} size={size} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
