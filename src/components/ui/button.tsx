import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { Slot } from 'radix-ui';

const buttonVariants = cva(
  // Press feedback (scale .98 / 120ms), one focus ring, and >= 44px targets on touch screens.
  "group/button relative inline-flex shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[background-color,border-color,color,box-shadow,transform] duration-(--duration-fast) ease-(--ease-out) outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Primary action: Forest Green with crisp studio elevation and tactile press feedback.
        default:
          'bg-primary text-primary-foreground shadow-[0_1px_2px_rgb(32_36_33/0.12)] hover:bg-[#264a3d] hover:shadow-[0_4px_12px_-4px_rgb(49_92_76/0.35)]',
        // Hero/main CTA: identical Forest Green treatment for calm visual restraint.
        accent:
          'bg-brand text-brand-foreground shadow-[0_1px_2px_rgb(32_36_33/0.12)] hover:bg-[#264a3d] hover:shadow-[0_6px_16px_-6px_rgb(49_92_76/0.4)]',
        outline:
          'border-line-strong bg-surface text-ink shadow-[0_1px_2px_rgb(32_36_33/0.04)] hover:border-brand/50 hover:bg-sand/55 aria-expanded:bg-sand/55',
        secondary:
          'border-line bg-surface-2 text-ink hover:bg-sand/75 aria-expanded:bg-sand/75',
        ghost:
          'text-ink-muted hover:text-ink hover:bg-sand/60 aria-expanded:bg-sand/60',
        destructive:
          'bg-danger text-destructive-foreground shadow-[0_1px_2px_rgb(32_36_33/0.12)] hover:bg-[#9b3125] focus-visible:outline-danger',
        link: 'text-brand underline-offset-4 hover:underline',
      },
      size: {
        default:
          'h-10 gap-2 px-4 max-md:h-11 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3',
        xs: "h-7 gap-1 rounded-sm px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-sm px-3 text-[0.8125rem] max-md:h-10 [&_svg:not([class*='size-'])]:size-3.5",
        lg: 'h-12 gap-2 px-5 text-[0.9375rem]',
        icon: 'size-10 max-md:size-11',
        'icon-xs': "size-7 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-8 rounded-sm max-md:size-10',
        'icon-lg': 'size-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
