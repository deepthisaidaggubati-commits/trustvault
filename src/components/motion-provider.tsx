'use client';

import type { ReactNode } from 'react';
import { MotionConfig } from 'motion/react';

// Wraps the app so every motion primitive automatically honours OS reduced-motion settings.
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
