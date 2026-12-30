"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";

function safeDestination(next: string | null, origin: string): string {
    if (!next?.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
    const url = new URL(next, origin);
    return url.origin === origin && !url.pathname.startsWith("//") ? `${url.pathname}${url.search}` : "/";
}

export function authDestination(): string {
    return safeDestination(new URLSearchParams(window.location.search).get("next"), window.location.origin);
}

function LinkWithDestination({ href, children }: { href: "/login" | "/signup"; children: ReactNode }) {
    const next = safeDestination(useSearchParams().get("next"), "https://tepki.invalid");
    const destination = next === "/" ? href : `${href}?next=${encodeURIComponent(next)}`;
    return <Link href={destination} className="underline text-primary hover:decoration-2">{children}</Link>;
}

export function AuthReturnLink({ href, children }: { href: "/login" | "/signup"; children: ReactNode }) {
    return <Suspense fallback={<Link href={href} className="underline text-primary hover:decoration-2">{children}</Link>}>
        <LinkWithDestination href={href}>{children}</LinkWithDestination>
    </Suspense>;
}
