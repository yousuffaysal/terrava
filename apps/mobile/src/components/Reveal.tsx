/**
 * Scroll reveal from the design's `data-rv`: a block fades up (44px, scale .96 → 1,
 * 760ms, cubic-bezier(.2,.8,.2,1)) the first time 12% of it enters the viewport,
 * and resets once it is scrolled back below the fold so it plays again.
 * Native-driver only (opacity + transform) so it stays smooth while scrolling.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, type HostInstance, type StyleProp, type ViewStyle } from 'react-native';

type Item = { y: number; h: number; shown: boolean; show: () => void; hide: () => void; measure: () => void };

const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);

/** One per scroll container. Plain object (not hooks) so it can be passed around freely. */
export class RevealController {
  /** Returns the scroll content node that positions are measured against. */
  root: () => HostInstance | null = () => null;

  setRoot = (get: () => HostInstance | null) => {
    this.root = get;
  };
  private items = new Set<Item>();
  private scrollY = 0;
  private viewH = 0;
  private frame: number | null = null;

  register = (item: Item) => {
    this.items.add(item);
    return () => {
      this.items.delete(item);
    };
  };

  /** Re-run visibility checks on the next frame. */
  check = () => {
    if (this.frame == null) this.frame = requestAnimationFrame(this.run);
  };

  onScroll = (y: number) => {
    this.scrollY = y;
    this.check();
  };

  onViewport = (h: number) => {
    this.viewH = h;
    this.check();
  };

  /** Content height changed: everything below may have moved. */
  onContentLayout = () => {
    this.items.forEach((it) => it.measure());
    this.check();
  };

  private run = () => {
    this.frame = null;
    const top = this.scrollY;
    const bottom = top + (this.viewH || 800);
    this.items.forEach((it) => {
      if (it.h === 0) return;
      const visible = it.y + it.h * 0.12 < bottom && it.y + it.h > top;
      if (visible && !it.shown) {
        it.shown = true;
        it.show();
      } else if (!visible && it.shown && it.y > bottom) {
        it.shown = false;
        it.hide();
      }
    });
  };
}

const Ctx = createContext<RevealController | null>(null);

export function useRevealController() {
  const [c] = useState(() => new RevealController());
  return c;
}

export function RevealProvider({ value, children }: { value: RevealController; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => (reduceMotion = v))
  .catch(() => {});

export function Reveal({ delay = 0, style, children }: { delay?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reg = useContext(Ctx);
  const ref = useRef<HostInstance>(null);
  // Outside a reveal scroller (or with reduced motion) content is simply shown.
  const [p] = useState(() => new Animated.Value(reg && !reduceMotion ? 0 : 1));
  const box = useRef<{ item: Item | null; anim: Animated.CompositeAnimation | null }>({ item: null, anim: null });

  useEffect(() => {
    if (!reg || reduceMotion) return;
    const item: Item = {
      y: 0,
      h: 0,
      shown: false,
      show: () => {
        box.current.anim?.stop();
        box.current.anim = Animated.timing(p, { toValue: 1, duration: 760, delay, easing: EASE, useNativeDriver: true });
        box.current.anim.start();
      },
      hide: () => {
        box.current.anim?.stop();
        p.setValue(0);
      },
      measure: () => {
        const node = ref.current;
        const root = reg.root();
        if (!node || !root) return;
        node.measureLayout(
          root,
          (_x, y, _w, h) => {
            item.y = y;
            item.h = h;
            reg.check();
          },
          () => {},
        );
      },
    };
    const holder = box.current;
    holder.item = item;
    const off = reg.register(item);
    item.measure();
    return () => {
      holder.item = null;
      off();
    };
  }, [reg, p, delay]);

  return (
    <Animated.View
      ref={ref}
      onLayout={() => box.current.item?.measure()}
      style={[
        style,
        {
          opacity: p,
          transform: [
            { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [44, 0] }) },
            { scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
