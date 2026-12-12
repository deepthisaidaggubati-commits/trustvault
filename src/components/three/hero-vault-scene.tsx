'use client';

import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import { VaultArt } from '@/components/ds/vault-art';

const VaultSculptureCanvas = dynamic(
  () =>
    import('@/components/three/vault-sculpture-canvas').then(
      (mod) => mod.VaultSculptureCanvas,
    ),
  {
    ssr: false,
    loading: () => <VaultArt className="mx-auto w-full max-w-md" />,
  },
);

export function HeroVaultScene() {
  const [fallback, setFallback] = useState(false);
  const handleFallback = useCallback(() => setFallback(true), []);

  if (fallback) {
    return <VaultArt className="animate-float mx-auto w-full max-w-md" />;
  }

  return <VaultSculptureCanvas onFallback={handleFallback} />;
}
