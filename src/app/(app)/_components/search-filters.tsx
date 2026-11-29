'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getFilterVocabularyAction } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SectionError } from '@/components/section-error';
import { useLanguage } from '@/context/language-provider';
import { useNavigation } from '@/context/navigation-provider';
import { FILTER_FIELDS, writeSearchFilters, type FilterField, type FilterVocabulary, type SearchFilters } from '@/lib/search-filters';

export function ClearSearchFiltersButton() {
  const router = useRouter();
  const params = useSearchParams();
  const { t } = useLanguage();
  const { isPending, startTransition } = useNavigation();
  return <Button variant="outline" disabled={isPending} onClick={() => {
    const next = writeSearchFilters(new URLSearchParams(params.toString()), {});
    startTransition(() => router.push(`/?${next}`));
  }}>{t.filters.clear}</Button>;
}

const MIN_SUGGESTION_CHARS = 3;

function FilterPicker({ field, selected, add, remove }: {
  field: FilterField; selected: string[];
  add: (value: string) => void; remove: (value: string) => void;
}) {
  const { t } = useLanguage();
  const { isPending } = useNavigation();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ key: string; data: FilterVocabulary | null } | null>(null);
  const ready = [...input.trim()].length >= MIN_SUGGESTION_CHARS;
  const key = `${field}:${input}:${retry}`;
  const current = ready && result?.key === key ? result : null;
  const items = current?.data?.items.filter(item => !selected.some(value =>
    value.toLowerCase() === item.value.toLowerCase())) ?? [];

  useEffect(() => {
    if (!expanded || !ready) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      getFilterVocabularyAction(field, input).then(data => {
        if (!cancelled) setResult({ key, data });
      }).catch((error: unknown) => {
        console.error('Filter vocabulary unavailable', field, error instanceof Error ? error.name : 'unknown');
        if (!cancelled) setResult({ key, data: null });
      });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [field, input, key, expanded, ready]);

  const choose = (value: string) => {
    add(value);
    setInput('');
    setActiveIndex(-1);
    setExpanded(false);
  };
  return <fieldset disabled={isPending} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
  }} className="relative min-w-0 rounded-md border bg-card p-3">
    <legend className="px-1 text-sm font-medium">{t.videoDetail[field]}</legend>
    <label htmlFor={id} className="sr-only">{t.videoDetail[field]}</label>
    <Input ref={inputRef} id={id} role="combobox" aria-autocomplete="list" aria-expanded={expanded}
      aria-controls={expanded ? `${id}-options` : undefined} autoComplete="off" maxLength={100}
      aria-activedescendant={expanded && activeIndex >= 0 && activeIndex < items.length ? `${id}-option-${activeIndex}` : undefined}
      value={input} disabled={isPending || selected.length >= 5} placeholder={t.filters.find}
      onFocus={() => setExpanded(true)}
      onChange={event => { setInput(event.target.value); setActiveIndex(-1); setExpanded(true); }}
      onKeyDown={event => {
        if (event.key === 'Escape') { setExpanded(false); return; }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          setExpanded(true);
          if (items.length) setActiveIndex(index =>
            event.key === 'ArrowDown' ? (index + 1) % items.length : (index <= 0 ? items.length - 1 : index - 1));
        } else if (event.key === 'Enter' && expanded && items.length) {
          event.preventDefault();
          choose(items[Math.max(0, activeIndex)].value);
        }
      }} />
    {expanded && <div className="mt-1 max-h-64 overflow-auto rounded-md border bg-popover p-2 shadow-md">
      {!ready && <p role="status" className="text-sm text-muted-foreground">{t.filters.minChars}</p>}
      {ready && !current && <p role="status" className="text-sm">{t.filters.loading}</p>}
      {current && !current.data && <div onMouseDown={event => event.preventDefault()}>
        <SectionError message={t.filters.unavailable} onRetry={() => {
        inputRef.current?.focus(); setRetry(value => value + 1); setExpanded(true);
      }} /></div>}
      <ul id={`${id}-options`} role="listbox" aria-label={t.videoDetail[field]}>
        {items.map((item, index) => <li key={item.value} id={`${id}-option-${index}`} role="option"
          aria-selected={activeIndex === index} className={`cursor-pointer rounded p-2 text-sm ${activeIndex === index ? 'bg-accent' : 'hover:bg-accent'}`}
          onMouseDown={event => event.preventDefault()} onClick={() => choose(item.value)}>
          {item.value} <span className="text-muted-foreground">({item.count})</span>
        </li>)}
      </ul>
      {current?.data && !items.length && <p role="status" className="text-sm">{t.filters.noLabels}</p>}
      {current?.data?.has_more && <p className="text-xs text-muted-foreground">{t.filters.refine}</p>}
    </div>}
    <div className="mt-2 flex flex-wrap gap-2">
      {selected.map(value => <Button key={value} size="sm" variant="secondary"
        aria-label={`${t.filters.remove}: ${value}`} onClick={() => remove(value)}>
        {value} <X aria-hidden="true" className="ml-1 h-3 w-3" />
      </Button>)}
    </div>
    {selected.length >= 5 && <p role="status" className="mt-2 text-xs">{t.filters.limit}</p>}
  </fieldset>;
}

export function SearchFilterControls({ filters }: { filters: SearchFilters | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const { t } = useLanguage();
  const { startTransition } = useNavigation();
  const titleId = useId();
  const update = (next: SearchFilters) => startTransition(() => {
    router.push(`/?${writeSearchFilters(new URLSearchParams(params.toString()), next)}`);
  });
  const count = FILTER_FIELDS.reduce((total, field) => total + (filters?.[field]?.length ?? 0), 0);
  return <div className={filters === null ? 'min-w-0 w-full text-left sm:flex-1' : 'shrink-0 text-left'}>
    {filters === null && <div role="alert" className="mb-2 space-y-2">
      <p>{t.filters.invalid}</p><ClearSearchFiltersButton />
    </div>}
    <Popover>
      <PopoverTrigger asChild>
        <Button variant={count ? 'secondary' : 'outline'} className="h-12" disabled={filters === null}>
          <SlidersHorizontal aria-hidden="true" />
          {t.filters.title}{count > 0 && ` (${count})`}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-labelledby={titleId}
        className="w-[min(42rem,calc(100vw-2rem))] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto">
        <section aria-labelledby={titleId} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id={titleId} className="text-lg font-medium">{t.filters.title}</h2>
            {count > 0 && <ClearSearchFiltersButton />}
          </div>
          <p className="text-sm text-muted-foreground">{t.filters.hint}</p>
          {filters && <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {FILTER_FIELDS.map(field => <FilterPicker key={field} field={field} selected={filters[field] ?? []}
              add={value => update({ ...filters, [field]: [...(filters[field] ?? []), value] })}
              remove={value => update({ ...filters, [field]: filters[field]?.filter(item => item !== value) ?? [] })} />)}
          </div>}
        </section>
      </PopoverContent>
    </Popover>
  </div>;
}

export function FilteredEmptyState() {
  const { t } = useLanguage();
  return <div className="my-8 space-y-3 text-center">
    <p role="status">{t.filters.noResults}</p><ClearSearchFiltersButton />
  </div>;
}

export function SearchResultsStatus({ total, page, exact }: { total: number; page: number; exact: boolean }) {
  const { t } = useLanguage();
  return <p role="status" aria-live="polite" className="mb-4 text-sm text-muted-foreground">
    {(exact ? t.filters.results : t.filters.candidates).replace('{count}', String(total)).replace('{page}', String(page))}
  </p>;
}
