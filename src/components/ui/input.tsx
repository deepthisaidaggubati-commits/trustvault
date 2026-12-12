import * as React from 'react';
import { cn } from 'cn';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'border-input bg-surface text-ink file:text-ink placeholder:text-ink-muted/80 disabled:bg-surface-2 aria-invalid:border-danger aria-invalid:focus-visible:outline-danger read-only:bg-surface-2 hover:border-ink-muted/75 focus-visible:border-brand focus-visible:outline-ring focus-visible:shadow-[0_0_0_3px_color-mix(in_oklab,var(--brand)_14%,transparent)] h-10 w-full min-w-0 rounded-md border px-3 py-1 text-base transition-[border-color,box-shadow,background-color] duration-(--duration-fast) outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 max-md:h-11 md:text-sm',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
