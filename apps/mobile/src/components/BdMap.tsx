/**
 * Bangladesh map drawn from the design's projected outline (data/bd-map.json),
 * with numbered pins placed by real lat/lng. Stand-in until MapLibre + a tile
 * provider are chosen (TRD §19 item 3); needs no network or native module.
 */
import { useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import map from '@/data/bd-map.json';
import { colors, radius, themed } from '@/theme/tokens';

import { Txt } from './Txt';

const { W, H, project } = map as { W: number; H: number; project: { x: number[]; y: number[] } };

/** lng/lat → map units (affine fit against the design's city points, error < 1.5 units). */
export function toMap(lat: number, lng: number) {
  return {
    x: project.x[0] * lng + project.x[1] * lat + project.x[2],
    y: project.y[0] * lng + project.y[1] * lat + project.y[2],
  };
}

type Pin = { key: string; lat: number; lng: number; label: string; highlight?: boolean };

export function BdMap({ pins, height = 300, onPinPress }: { pins: Pin[]; height?: number; onPinPress?: (key: string) => void }) {
  const [width, setWidth] = useState(0);
  // Fit the whole country into the box, centred.
  const scale = width ? Math.min(width / W, height / H) * 0.92 : 0;
  const ox = (width - W * scale) / 2;
  const oy = (height - H * scale) / 2;

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: radius.xl, backgroundColor: '#D6DFCC', overflow: 'hidden' }}
      accessibilityLabel="Map of Bangladesh"
    >
      {width > 0 ? (
        <>
          <Svg width={width} height={height} viewBox={`${-ox / scale} ${-oy / scale} ${width / scale} ${height / scale}`}>
            <Path d={map.outline} fill={themed('#F5F4EF', '#081613')} stroke="#B9C4AC" strokeWidth={3} />
            <Path d={map.rivers} fill="none" stroke="#A9CFE0" strokeWidth={2} />
          </Svg>
          {pins.map((p, i) => {
            const m = toMap(p.lat, p.lng);
            const left = ox + m.x * scale;
            const top = oy + m.y * scale;
            const size = p.highlight ? 40 : 32;
            return (
              <Pressable
                key={p.key}
                onPress={() => onPinPress?.(p.key)}
                accessibilityRole="button"
                accessibilityLabel={p.label}
                hitSlop={8}
                style={{
                  position: 'absolute',
                  left: left - size / 2,
                  top: top - size / 2,
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  backgroundColor: p.highlight ? colors.teal : colors.ink,
                  borderWidth: 3,
                  borderColor: colors.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: p.highlight ? 2 : 1,
                }}
              >
                <Txt font="label" size={p.highlight ? 15 : 13} weight={800} color={p.highlight ? colors.lime : colors.white}>
                  {String(i + 1)}
                </Txt>
              </Pressable>
            );
          })}
        </>
      ) : null}
    </View>
  );
}
