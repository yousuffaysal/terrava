/** Shared motion helpers for the sign-in screens (native driver, reduce-motion aware). */
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Easing } from 'react-native';

/** Handoff easing cubic-bezier(.2,.8,.2,1). */
export const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);

export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}
