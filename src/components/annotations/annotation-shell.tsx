"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-provider";
import { useLanguage } from "@/context/language-provider";
import { annotationApi } from "@/lib/annotations";

export function AnnotationError({ message }: { message: string }) {
  return <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive whitespace-pre-wrap">{message}</p>;
}

export function AnnotationShell({ children, adminOnly = false, compact = false }: {
  children: React.ReactNode; adminOnly?: boolean; compact?: boolean;
}) {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const a = t.annotation;
  const pathname = usePathname();
  return (
    <div className={`mx-auto w-full max-w-[1440px] px-4 md:px-8 ${compact ? "py-3 space-y-3" : "py-6 md:py-8 space-y-6"}`}>
      {loading ? <p role="status">{a.loading}</p> : !user ? (
        <div className="rounded-xl border p-8 space-y-4">
          <h1 className="font-headline text-2xl font-bold">{a.title}</h1>
          <p>{a.login}</p>
          <Button asChild><Link href={`/login?next=${encodeURIComponent(pathname)}`}>{a.signIn}</Link></Button>
        </div>
      ) : <AuthorizedContent key={user.uid} adminOnly={adminOnly} compact={compact}>{children}</AuthorizedContent>}
    </div>
  );
}

function AuthorizedContent({ children, adminOnly, compact }: { children: React.ReactNode; adminOnly: boolean; compact: boolean }) {
  const { isAdmin } = useAuth();
  const { t } = useLanguage();
  const a = t.annotation;
  const pathname = usePathname();
  const [admin, setAdmin] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    annotationApi.me().then(result => {
      if (active) { setAdmin(result.is_admin); setChecked(true); }
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : "Annotation request failed.");
    });
    return () => { active = false; };
  }, [attempt]);

  return (
    <div className={compact ? "space-y-3" : "space-y-6"}>
      <nav aria-label={a.workspace} className={`flex flex-wrap rounded-xl border bg-card ${compact ? "gap-1 p-1 text-xs" : "gap-2 p-2 text-sm"}`}>
        {[
          ...(checked && admin && isAdmin ? [
            { href: "/annotate", label: a.title, active: pathname.startsWith("/annotate") },
            { href: "/admin/annotations/catalog", label: a.catalog, active: pathname === "/admin/annotations/catalog" },
            { href: "/admin/aliases", label: a.aliasesTitle, active: pathname === "/admin/aliases" },
            { href: "/admin/trending", label: t.trendingAdminTitle, active: pathname === "/admin/trending" },
          ] : []),
          { href: "/contributions", label: a.mine, active: pathname === "/contributions" },
        ].map(link => <Link key={link.href} href={link.href} aria-current={link.active ? "page" : undefined}
          className={`rounded-lg transition-colors ${compact ? "px-3 py-1" : "px-4 py-2"} ${link.active ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
          {link.label}
        </Link>)}
      </nav>
      {error ? (
        <div className="space-y-3"><AnnotationError message={error} /><Button onClick={() => { setError(""); setAttempt(n => n + 1); }}>{a.retry}</Button></div>
      ) : !checked ? <p role="status">{a.loading}</p> : adminOnly && (!admin || !isAdmin) ? (
        <AnnotationError message={a.noAccess} />
      ) : children}
    </div>
  );
}
