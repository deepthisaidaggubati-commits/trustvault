'use client';

import { ToggleGroup } from 'radix-ui';
import type { LucideIcon } from 'lucide-react';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  icon?: LucideIcon;
};

// Single-select segmented control (radix ToggleGroup: arrow-key roving focus, aria-pressed).
export function SegmentedControl<T extends string>({
  value,
  onValueChange,
  options,
  ariaLabel,
  disabled,
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: SegmentOption<T>[];
  ariaLabel: string;
  disabled?: boolean;
}) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => {
        // Radix allows deselecting; a permission must always be chosen.
        if (v) onValueChange(v as T);
      }}
      aria-label={ariaLabel}
      disabled={disabled}
      className="border-line bg-surface-2 grid w-full auto-cols-fr grid-flow-col gap-1 rounded-md border p-1"
    >
      {options.map(({ value: v, label, icon: Icon }) => (
        <ToggleGroup.Item
          key={v}
          value={v}
          className="text-ink-muted hover:text-ink data-[state=on]:bg-surface data-[state=on]:text-ink data-[state=on]:border-brand/40 data-[state=on]:[&_svg]:text-brand data-[state=on]:shadow-[0_2px_10px_-4px_color-mix(in_oklab,var(--brand)_55%,transparent)] inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-transparent px-3 text-sm font-medium transition-[background-color,border-color,color,box-shadow] duration-(--duration-fast) disabled:opacity-50 max-md:h-10"
        >
          {Icon && <Icon className="size-4" aria-hidden="true" />}
          {label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
