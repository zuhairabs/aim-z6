import * as React from 'react';
import { cn } from '../../lib/utils';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        'flex h-10 w-full rounded-xl border border-[#D1C3B5] bg-white px-3.5 py-2 text-sm text-[#302A27] shadow-[0_1px_2px_rgba(126,101,93,0.06)] placeholder:text-[#807873]/80 transition-all focus-visible:outline-none focus-visible:border-[#7E655D] focus-visible:ring-2 focus-visible:ring-[#577A98]/20 disabled:cursor-not-allowed disabled:bg-[#FBF8F5] disabled:opacity-70',
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        'flex min-h-[96px] w-full rounded-lg border border-[#D1C3B5] bg-white px-3 py-2.5 text-sm text-[#302A27] placeholder:text-[#807873] transition-colors focus-visible:outline-none focus-visible:border-[#577A98] focus-visible:ring-2 focus-visible:ring-[#577A98]/25 disabled:cursor-not-allowed disabled:bg-[#FBF8F5] disabled:opacity-70',
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = 'Textarea';
