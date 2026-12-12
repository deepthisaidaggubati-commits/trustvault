'use client';

import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import { VaultArt } from '@/components/ds/vault-art';

const VaultLatticeCanvas = dynamic(
  () =>
    import('@/components/three/vault-lattice-canvas').then(
      (mod) => mod.VaultLatticeCanvas,
    ),
  {
    ssr: false,
    loading: () => <VaultArt className="w-full" />,
  },
);

export function HeroVaultScene() {
  const [fallback, setFallback] = useState(false);
  const handleFallback = useCallback(() => setFallback(true), []);

  if (fallback) {
    return <VaultArt className="animate-float w-full" />;
  }

  return (
    <div className="relative">
      <VaultLatticeCanvas onFallback={handleFallback} />
    </div>
  );
}
