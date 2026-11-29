import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function setCookie(name: string, value: string, days?: number) {
  if (typeof document === 'undefined') return;
  let expires = "";
  if (typeof days === 'number') {
      const date = new Date();
      date.setTime(date.getTime() + (days*24*60*60*1000));
      expires = "; expires=" + date.toUTCString();
  }
  document.cookie = name + "=" + (value || "")  + expires + "; path=/";
}

export function getCookie(name:string): string | null {
  if (typeof document === 'undefined') return null;
  const nameEQ = name + "=";
  const ca = document.cookie.split(';');
  for(let i=0; i < ca.length; i++) {
      let c = ca[i];
      while (c.charAt(0)==' ') c = c.substring(1,c.length);
      if (c.indexOf(nameEQ) == 0) return c.substring(nameEQ.length,c.length);
  }
  return null;
}

export function slugify(text: string): string {
  const turkishCharMap: Record<string, string> = {
    'ç': 'c', 'Ç': 'C',
    'ğ': 'g', 'Ğ': 'G',
    'ı': 'i', 'İ': 'I',
    'ö': 'o', 'Ö': 'O',
    'ş': 's', 'Ş': 'S',
    'ü': 'u', 'Ü': 'U',
    'â': 'a', 'Â': 'A',
    'î': 'i', 'Î': 'I',
    'û': 'u', 'Û': 'U',
  };

  return text
    .split('')
    .map(char => turkishCharMap[char] || char)
    .join('')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function createVideoSlug(title: string): string {
  return slugify(title);
}

export function isTwitterUsername(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_]{1,15}(?![\s\S])/.test(value);
}

// Check if the last part of a slug looks like a tweet ID (numeric, 15+ digits)
export function extractTweetIdFromSlug(slug: string): string | null {
  const parts = slug.split('-');
  const lastPart = parts[parts.length - 1];
  // Tweet IDs are numeric and typically 15-20 digits
  if (/^\d{15,}$/.test(lastPart)) {
    return lastPart;
  }
  return null;
}

// Get the slug part without the ID (for backwards compatibility)
export function getSlugWithoutId(slug: string): string {
  const parts = slug.split('-');
  const lastPart = parts[parts.length - 1];
  // If the last part looks like a tweet ID, remove it
  if (/^\d{15,}$/.test(lastPart)) {
    return parts.slice(0, -1).join('-');
  }
  return slug;
}
