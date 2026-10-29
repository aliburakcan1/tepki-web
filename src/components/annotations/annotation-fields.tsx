"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/context/language-provider";
import { annotationApi, type AnnotationFields, type VocabularyField } from "@/lib/annotations";

const MAX_ITEMS = 25;
const MAX_ITEM_LENGTH = 100;

export function splitValues(text: string): string[] {
  return text.split(/[,\n]/).map(item => item.trim().replace(/\s+/g, " ")).filter(Boolean);
}

export function mergeValues(current: string[], additions: string[]): string[] {
  const next = [...current];
  for (const item of additions) {
    if (next.length >= MAX_ITEMS) break;
    if (item.length > MAX_ITEM_LENGTH) continue;
    if (!next.some(existing => existing.toLocaleLowerCase("tr") === item.toLocaleLowerCase("tr"))) next.push(item);
  }
  return next;
}

function useVocabulary(field: VocabularyField, search: string, enabled: boolean) {
  const { t } = useLanguage();
  const [options, setOptions] = useState<string[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      annotationApi.vocabulary(field, search, controller.signal).then(result => {
        setOptions(result.values);
        setError("");
      }).catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setOptions([]);
          setError(err instanceof Error ? err.message : t.annotation.failed);
        }
      });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [field, search, enabled, t.annotation.failed]);
  return { options, error };
}

function ChipInput({ field, label, value, onChange, disabled }: {
  field: "people" | "tags"; label: string; value: string[];
  onChange: (value: string[]) => void; disabled: boolean;
}) {
  const { t } = useLanguage();
  const a = t.annotation;
  const id = useId();
  const listId = `${id}-options`;
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(true);
  const [active, setActive] = useState(-1);
  const { options, error } = useVocabulary(field, query, focused && !disabled);
  const visible = options.filter(item => !value.some(existing => existing.toLocaleLowerCase("tr") === item.toLocaleLowerCase("tr"))).slice(0, 8);
  const showList = focused && open && !disabled && visible.length > 0;
  const activeIndex = active < visible.length ? active : -1;

  function add(items: string[]) {
    const next = mergeValues(value, items);
    if (next.length !== value.length) onChange(next);
    setQuery("");
    setActive(-1);
  }

  return (
    <div className="relative space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div onClick={() => input.current?.focus()}
        className={`flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1 text-sm ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ${disabled ? "cursor-not-allowed opacity-50" : "cursor-text"}`}>
        {value.map(item => (
          <span key={item} className="inline-flex max-w-full items-center gap-1 rounded-full bg-primary/10 py-0.5 pl-2.5 pr-1 text-sm">
            <span className="break-all">{item}</span>
            <button type="button" disabled={disabled} aria-label={`${a.remove}: ${item}`}
              onClick={event => { event.stopPropagation(); onChange(value.filter(existing => existing !== item)); }}
              className="rounded-full p-0.5 hover:bg-primary/20 focus-visible:outline focus-visible:outline-2"><X className="h-3 w-3" /></button>
          </span>
        ))}
        <input ref={input} id={id} data-field={field} value={query} disabled={disabled} maxLength={MAX_ITEM_LENGTH} autoComplete="off"
          role="combobox" aria-expanded={showList} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={showList && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          placeholder={value.length ? "" : a.chipHint}
          className="min-w-[8rem] flex-1 bg-transparent py-1 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
          onFocus={() => { setFocused(true); setOpen(true); }}
          onBlur={() => { setFocused(false); if (query.trim()) add(splitValues(query)); }}
          onChange={event => { setQuery(event.target.value); setOpen(true); setActive(-1); }}
          onPaste={event => {
            const text = event.clipboardData.getData("text");
            if (/[,\n]/.test(text)) { event.preventDefault(); add(splitValues(query + text)); }
          }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return;
            if ((event.ctrlKey || event.metaKey) && (event.key === "Enter" || event.key.toLowerCase() === "s")) {
              if (query.trim()) add(splitValues(query));
              return;
            }
            if (event.key === "ArrowDown" && visible.length) {
              event.preventDefault(); setOpen(true); setActive(activeIndex + 1 >= visible.length ? 0 : activeIndex + 1);
            } else if (event.key === "ArrowUp" && visible.length) {
              event.preventDefault(); setOpen(true); setActive(activeIndex <= 0 ? visible.length - 1 : activeIndex - 1);
            } else if (event.key === "Enter") {
              event.preventDefault();
              add(showList && activeIndex >= 0 ? [visible[activeIndex]] : splitValues(query));
            } else if (event.key === ",") {
              event.preventDefault(); add(splitValues(query));
            } else if (event.key === "Tab" && query.trim()) {
              add(splitValues(query));
            } else if (event.key === "Backspace" && !query && value.length) {
              onChange(value.slice(0, -1));
            } else if (event.key === "Escape" && showList) {
              event.preventDefault(); setOpen(false);
            }
          }} />
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {showList && (
        <ul id={listId} role="listbox" aria-label={label}
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-auto rounded-md border bg-popover p-1 text-sm shadow-lg">
          {visible.map((item, index) => (
            <li key={item} id={`${listId}-${index}`} role="option" aria-selected={index === activeIndex}
              onMouseDown={event => { event.preventDefault(); add([item]); }} onMouseEnter={() => setActive(index)}
              className={`cursor-pointer rounded px-2 py-1.5 ${index === activeIndex ? "bg-accent text-accent-foreground" : ""}`}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ScalarInput({ field, label, value, onChange, disabled }: {
  field: "program" | "music" | "animal" | "sport"; label: string; value: string;
  onChange: (value: string) => void; disabled: boolean;
}) {
  const { t } = useLanguage();
  const id = useId();
  const [focused, setFocused] = useState(false);
  const { options, error } = useVocabulary(field, value, focused && !disabled);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} data-field={field} value={value} disabled={disabled} maxLength={200} autoComplete="off"
        placeholder={t.annotation.search} list={`${id}-options`} onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)} onChange={event => onChange(event.target.value)} />
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <datalist id={`${id}-options`}>{options.map(item => <option key={item} value={item} />)}</datalist>
    </div>
  );
}

interface FieldsProps {
  fields: AnnotationFields; onChange: (fields: AnnotationFields) => void; disabled?: boolean;
}

const DETAIL_FIELDS = ["program", "music", "sport", "animal"] as const;

export function AnnotationFieldsForm({ fields, onChange, disabled = false, titleError = "" }: FieldsProps & {
  titleError?: string;
}) {
  const { t } = useLanguage();
  const a = t.annotation;
  const id = useId();
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-title`}>{a.heading} *</Label>
        <Input id={`${id}-title`} data-field="title" value={fields.title} maxLength={200} disabled={disabled}
          aria-invalid={titleError ? true : undefined} aria-describedby={titleError ? `${id}-title-error` : undefined}
          className={titleError ? "border-destructive" : undefined}
          placeholder={a.headingHint} onChange={event => onChange({ ...fields, title: event.target.value })} />
        {titleError && <p id={`${id}-title-error`} role="alert" className="text-xs text-destructive">{titleError}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-content`}>{a.content}</Label>
        <Textarea id={`${id}-content`} data-field="content" value={fields.content} maxLength={5000} rows={3} disabled={disabled}
          className="max-h-72 min-h-[5.5rem] [field-sizing:content]"
          aria-describedby={`${id}-hint`} onChange={event => onChange({ ...fields, content: event.target.value })} />
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">{a.contentHint}</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChipInput field="tags" label={a.tags} value={fields.tags} disabled={disabled}
          onChange={value => onChange({ ...fields, tags: value })} />
        <ChipInput field="people" label={a.people} value={fields.people} disabled={disabled}
          onChange={value => onChange({ ...fields, people: value })} />
      </div>
      <fieldset className="space-y-3 border-t pt-4">
        <legend className="sr-only">{a.details}</legend>
        <p aria-hidden className="text-sm font-medium">{a.details}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {DETAIL_FIELDS.map(field => (
            <ScalarInput key={field} field={field} label={a[field]} value={fields[field]} disabled={disabled}
              onChange={value => onChange({ ...fields, [field]: value })} />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
