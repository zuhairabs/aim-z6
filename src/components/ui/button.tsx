import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#577A98] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF8F5] disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-[#314F6A] text-white shadow-[0_4px_12px_rgba(49,79,106,0.22)] hover:bg-[#274056] active:bg-[#1E3346]',
        earth:
          'bg-[#7E655D] text-white shadow-[0_4px_12px_rgba(126,101,93,0.25)] hover:bg-[#584640] active:bg-[#473732]',
        secondary: 'bg-[#D1C3B5] text-[#584640] hover:bg-[#C4B4A4] active:bg-[#B8A694]',
        soft: 'bg-[#EEE5DA] text-[#584640] border border-[#D1C3B5] hover:bg-white hover:border-[#7E655D]',
        outline: 'border border-[#D1C3B5] bg-white text-[#584640] shadow-[0_1px_2px_rgba(126,101,93,0.08)] hover:bg-[#FBF8F5] hover:border-[#7E655D]',
        ghost: 'text-[#584640] hover:bg-[#EEE5DA]',
        support: 'bg-[#577A98] text-white shadow-[0_4px_12px_rgba(87,122,152,0.25)] hover:bg-[#314F6A]',
        destructive:
          'bg-[#EE6166] text-white shadow-[0_5px_14px_rgba(238,97,102,0.32)] hover:bg-[#DC4F54]',
        link: 'text-[#314F6A] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8.5 rounded-lg px-3 text-xs',
        lg: 'h-11 rounded-xl px-6 text-sm',
        pill: 'h-10 rounded-full px-5 text-sm font-semibold',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
