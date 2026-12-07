import * as React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  buttonLabel?: string;
  onSubmit?: () => void;
}

/**
 * Hidayat Library-inspired elevated search bar with a solid warm-earth action cap.
 */
export function SearchBar({
  value,
  onChange,
  placeholder = 'Search...',
  className,
  buttonLabel = 'Search',
  onSubmit,
}: SearchBarProps) {
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className={cn(
        'relative flex h-11 w-full items-center overflow-hidden rounded-xl border border-[#D1C3B5] bg-white shadow-[0_2px_8px_rgba(126,101,93,0.08)] focus-within:border-[#7E655D] focus-within:ring-2 focus-within:ring-[#577A98]/20',
        className,
      )}
    >
      <Search className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-[#7E655D]/70" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm font-medium text-[#584640] placeholder:font-normal placeholder:text-[#7E655D]/55 focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="mr-1.5 rounded-full p-1 text-[#7E655D]/70 transition-colors hover:bg-[#EEE5DA] hover:text-[#584640] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
      <button
        type="submit"
        className="flex h-full shrink-0 items-center justify-center bg-[#7E655D] px-4 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-[#584640] cursor-pointer sm:px-5"
      >
        {buttonLabel}
      </button>
    </form>
  );
}
