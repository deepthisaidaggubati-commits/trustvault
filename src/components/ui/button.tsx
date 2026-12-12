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
        // Solid cerulean with a light sweep and soft glow on hover.
        default:
          'shine bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.22)] hover:bg-primary/92 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_8px_24px_-8px_var(--brand)]',
        // The main call to action: cerulean, same treatment, used at most once per view.
        accent:
          'shine bg-brand text-brand-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] hover:bg-brand/92 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_30px_-8px_var(--brand)]',
        outline:
          'border-line bg-surface text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.03)] hover:border-brand/45 hover:bg-accent aria-expanded:bg-accent',
        secondary:
          'border-line bg-surface-2 text-ink hover:border-line-strong/70 hover:bg-accent aria-expanded:bg-accent',
        ghost: 'text-ink-muted hover:text-ink hover:bg-accent aria-expanded:bg-accent',
        destructive:
          'bg-danger text-destructive-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.2)] hover:bg-danger/90 hover:shadow-[0_8px_22px_-10px_var(--danger)] focus-visible:outline-danger',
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
