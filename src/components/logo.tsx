import { Film } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

export function Logo({ className, inHeader = false, label = "Tepki ana sayfa" }: { className?: string; inHeader?: boolean; label?: string }) {
  return (
    <Link href="/" className={cn(
      "flex items-center gap-2 text-primary font-headline transition-transform hover:scale-105",
      inHeader ? "text-2xl" : "text-4xl md:text-6xl",
      className
    )} aria-label={label.startsWith("Tepki") ? label : `Tepki — ${label}`}>
      <Film className={inHeader ? "h-6 w-6" : "h-10 w-10 md:h-14 md:w-14"} />
      <span className={cn("font-bold", inHeader && "hidden md:inline")}>Tepki</span>
    </Link>
  );
}
