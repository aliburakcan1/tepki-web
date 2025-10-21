'use client'

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { getCookie, setCookie } from '@/lib/utils';
import { logUserActivityAction } from '@/app/actions';
import { useAuth } from '@/context/auth-provider';

const USER_ID_COOKIE = 'tepki_user_id';

export function ActivityTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  useEffect(() => {
    let userId = getCookie(USER_ID_COOKIE);
    if (!userId) {
      try {
        userId = crypto.randomUUID();
        setCookie(USER_ID_COOKIE, userId, 365);
      } catch (error) {
        console.error("Could not generate UUID for tracking.", error)
        return;
      }
    }

    const activity = {
      userId: user?.uid || userId,
      isLoggedIn: !!user,
      path: pathname,
      query: searchParams.toString(),
      timestamp: new Date().toISOString(),
    };

    logUserActivityAction(activity);

  }, [pathname, searchParams, user]);

  return null;
}
