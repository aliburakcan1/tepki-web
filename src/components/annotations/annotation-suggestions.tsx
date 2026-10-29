"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useLanguage } from "@/context/language-provider";
import { annotationApi, type AnnotationFields, type AnnotationSuggestions as Suggestions } from "@/lib/annotations";
import { mergeValues } from "./annotation-fields";

const ORDER = ["tags", "people", "program", "music", "sport", "animal"] as const;

export function AnnotationSuggestions({ tweetId, fields, onChange, disabled = false }: {
  tweetId: string; fields: AnnotationFields; onChange: (fields: AnnotationFields) => void; disabled?: boolean;
}) {
  const { t } = useLanguage();
  const a = t.annotation;
  const text = `${fields.title}\n${fields.content}`.trim();
  const [result, setResult] = useState<{ text: string; data: Suggestions } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (disabled || text.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      annotationApi.suggestions(tweetId, text, controller.signal).then(data => {
        setResult({ text, data });
        setFailed(false);
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    }, 700);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [tweetId, text, disabled]);

  if (disabled) return null;
  const data = result?.data;
  const same = (left: string, right: string) => left.toLocaleLowerCase("tr") === right.toLocaleLowerCase("tr");
  const groups = data ? ORDER.map(field => {
    const current = fields[field];
    const values = Array.isArray(current)
      ? data.values[field].filter(item => !current.some(existing => same(existing, item)))
      : current.trim() ? [] : data.values[field];
    return { field, values };
  }).filter(group => group.values.length > 0) : [];

  function add(field: (typeof ORDER)[number], item: string) {
    const current = fields[field];
    onChange(Array.isArray(current) ? { ...fields, [field]: mergeValues(current, [item]) } : { ...fields, [field]: item });
  }

  const message = text.length < 3 ? a.suggestionsWaiting
    : failed || data?.available === false ? a.suggestionsUnavailable
    : data && groups.length === 0 ? a.suggestionsEmpty : "";
  return (
    <section aria-label={a.suggestions} className="rounded-xl border border-dashed bg-card/60 p-4 space-y-3">
      <div className="space-y-0.5">
        <h2 className="text-sm font-semibold">{a.suggestions}</h2>
        <p className="text-xs text-muted-foreground">{a.suggestionsHint}</p>
      </div>
      {message ? <p role="status" className="text-xs text-muted-foreground">{message}</p> : !data ? (
        <p role="status" className="text-xs text-muted-foreground">{a.loading}</p>
      ) : (
        <dl className="space-y-2">
          {groups.map(group => (
            <div key={group.field} className="flex flex-wrap items-center gap-1.5">
              <dt className="mr-1 text-xs text-muted-foreground">{a[group.field]}:</dt>
              {group.values.map(item => (
                <dd key={item}>
                  <button type="button" onClick={() => add(group.field, item)}
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs hover:bg-accent focus-visible:outline focus-visible:outline-2">
                    <Plus className="h-3 w-3" aria-hidden />{item}
                  </button>
                </dd>
              ))}
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
