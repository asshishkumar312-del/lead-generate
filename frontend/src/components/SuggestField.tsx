"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { InputHTMLAttributes, Ref } from "react";

export interface Suggestion {
  name: string;
  detail?: string;
  region?: string;
  country?: string;
}

export interface SuggestResult {
  suggestions: Suggestion[];
  /** "google" must be credited next to the list (Google Maps Platform policy). */
  source?: string;
}

/** A text field that offers matches while you type. Any other text is still allowed. */
export function SuggestField({
  id,
  value,
  onText,
  onPick,
  load,
  delay = 160,
  openOnFocus = false,
  listClassName = "w-full",
  inputRef,
  ...input
}: {
  id: string;
  value: string;
  onText: (text: string) => void;
  onPick: (s: Suggestion) => void;
  load: (text: string) => SuggestResult | Promise<SuggestResult>;
  delay?: number;
  openOnFocus?: boolean;
  listClassName?: string;
  inputRef?: Ref<HTMLInputElement>;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "id">) {
  const listId = useId();
  const [result, setResult] = useState<SuggestResult>({ suggestions: [] });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  function ask(text: string, wait: number) {
    clearTimeout(timer.current);
    const mine = ++request.current;
    timer.current = setTimeout(async () => {
      try {
        const next = await load(text);
        if (mine !== request.current) return; // a newer letter was typed
        setResult(next);
        setActive(-1);
        setOpen(next.suggestions.length > 0);
      } catch {
        if (mine === request.current) setOpen(false);
      }
    }, wait);
  }

  function close() {
    request.current++;
    clearTimeout(timer.current);
    setOpen(false);
    setActive(-1);
  }

  function pick(s: Suggestion) {
    close();
    onPick(s);
  }

  const items = result.suggestions;

  return (
    <div className="relative">
      <input
        {...input}
        id={id}
        ref={inputRef}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          onText(e.target.value);
          ask(e.target.value, delay);
        }}
        onFocus={() => {
          if (openOnFocus) ask(value, 0);
        }}
        onBlur={close}
        onKeyDown={(e) => {
          if (!open) {
            if (e.key === "ArrowDown") ask(value, 0);
            return;
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive((i) => (i < 0 && step < 0 ? items.length - 1 : (i + step + items.length) % items.length));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            pick(items[active]);
          } else if (e.key === "Escape") {
            e.preventDefault();
            close();
          }
        }}
      />
      <div
        hidden={!open}
        className={`absolute left-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-[#D5D1C5] bg-white shadow-[0_12px_32px_rgba(17,18,22,0.14)] ${listClassName}`}
      >
        <ul id={listId} role="listbox" aria-label="Suggestions" className="max-h-72 overflow-y-auto py-1">
          {items.map((s, i) => (
            <li
              key={`${s.name}|${s.detail}|${i}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // Keeps the field focused, so the list is still there for the click.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
              onMouseMove={() => setActive(i)}
              className={`flex min-h-11 cursor-pointer flex-col justify-center px-3.5 py-1.5 ${i === active ? "bg-emerald-50" : ""}`}
            >
              <span className="text-[15px] font-semibold text-[#111216]">{s.name}</span>
              {s.detail ? <span className="text-[13px] text-[#4B4F5C]">{s.detail}</span> : null}
            </li>
          ))}
        </ul>
        {result.source === "google" ? (
          <p translate="no" className="border-t border-[#ECE9E0] px-3.5 py-1.5 text-right text-[12px] text-[#5E5E5E]">
            Google Maps
          </p>
        ) : null}
      </div>
    </div>
  );
}
