import { Search, X } from "lucide-react";
import type { RefObject } from "react";

interface StudentSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  inputId?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  shortcutHint?: string;
}

export function StudentSearchBar({
  value,
  onChange,
  placeholder = "Search by student name, ID, or school email...",
  disabled = false,
  inputId = "student-search-input",
  inputRef,
  shortcutHint,
}: StudentSearchBarProps) {
  return (
    <div className="relative flex-1 min-w-[220px]">
      <label htmlFor={inputId} className="sr-only">
        Search students
      </label>
      <Search
        size={16}
        strokeWidth={2}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5e6d69]"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        id={inputId}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300/90 bg-[#f6f7f6]/60 py-2.5 pl-10 pr-10 text-sm text-[#101917] placeholder:text-slate-400 transition focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
      />
      {value.length > 0 ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-700"
        >
          <X size={14} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : shortcutHint ? (
        <kbd
          aria-hidden="true"
          className="pointer-events-none hidden sm:inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 h-5 min-w-[20px] rounded border border-slate-300 bg-white px-1.5 font-mono text-[10px] font-semibold text-slate-500 shadow-2xs"
        >
          {shortcutHint}
        </kbd>
      ) : null}
    </div>
  );
}
