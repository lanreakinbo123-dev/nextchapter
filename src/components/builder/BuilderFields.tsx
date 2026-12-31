"use client";

import { useId, useMemo, useState } from "react";
import { filterSuggestions } from "@/lib/builder-options";

export function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <label className="block" htmlFor={id}>
      <span className="block text-xs font-medium text-slate-300 mb-1">{label}</span>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white"
      />
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  disabled,
  placeholder = "Select",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  disabled?: boolean;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <label className="block" htmlFor={id}>
      <span className="block text-xs font-medium text-slate-300 mb-1">{label}</span>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white disabled:opacity-50"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

export function AutocompleteField({
  label,
  value,
  onChange,
  options,
  fromFirstLetter = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  fromFirstLetter?: boolean;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const matches = useMemo(() => filterSuggestions(options, value, fromFirstLetter), [options, value, fromFirstLetter]);

  return (
    <div className="relative">
      <label className="block" htmlFor={id}>
        <span className="block text-xs font-medium text-slate-300 mb-1">{label}</span>
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open && matches.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-3 text-sm text-white"
        />
      </label>
      {open && matches.length > 0 ? (
        <ul id={listId} role="listbox" className="absolute z-20 mt-1 w-full rounded-xl border border-white/10 bg-[#0b1220] shadow-xl max-h-56 overflow-y-auto">
          {matches.map((item) => (
            <li key={item} role="option" aria-selected={item === value}>
              <button
                type="button"
                className="w-full text-left px-3 py-3 text-sm text-white hover:bg-white/10"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(item);
                  setOpen(false);
                }}
              >
                {item}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function SuggestionChips({
  items,
  selected,
  onToggle,
  loading,
  error,
  actionLabel,
  onAction,
}: {
  items: string[];
  selected?: string[];
  onToggle: (item: string) => void;
  loading?: boolean;
  error?: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={onAction}
        disabled={loading}
        className="w-full sm:w-auto px-4 py-3 rounded-xl font-bold text-sm text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-60"
      >
        {loading ? "Suggesting..." : actionLabel}
      </button>
      {error ? <p className="text-sm text-amber-300">{error}</p> : null}
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item) => {
            const active = selected?.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => onToggle(item)}
                className={`text-left rounded-2xl border px-3 py-3 text-sm ${
                  active ? "border-amber-400 bg-amber-500/15 text-white" : "border-white/10 bg-white/[0.03] text-slate-100"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export async function requestSuggestions(body: Record<string, unknown>) {
  const res = await fetch("/api/suggest", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not load suggestions.");
  return data as {
    items?: string[];
    openings?: string[];
    strengths?: string[];
    motivation?: string[];
    goals?: string[];
    experience?: string[];
    source?: string;
  };
}
