
"use client";

import { startTransition, useState, useEffect, useCallback } from 'react';
import { useToast } from "@/hooks/use-toast";
import type { Video } from '@/lib/types';
import { useAuth } from '@/context/auth-provider';
import { useLanguage } from '@/context/language-provider';
import { getVideoDetailsAction } from '@/app/actions';
import { db } from '@/lib/firebase';
import { track } from '@/lib/analytics';
import { 
    doc, 
    getDoc, 
    setDoc, 
    updateDoc, 
    arrayUnion, 
    arrayRemove,
    onSnapshot 
} from 'firebase/firestore';

const getFavoritesFromStorage = (userId: string | undefined): string[] => {
    if (typeof window === 'undefined' || !userId) return [];
    const favorites = localStorage.getItem(`favorites_${userId}`);
    return favorites ? JSON.parse(favorites) : [];
};

const migrateFavoritesToFirestore = async (userId: string, favorites: string[]) => {
    try {
        const userFavoritesRef = doc(db, 'favorites', userId);
        await setDoc(userFavoritesRef, {
            videoIds: favorites,
            updatedAt: new Date().toISOString()
        });
        // Clear localStorage after successful migration
        if (typeof window !== 'undefined') {
            localStorage.removeItem(`favorites_${userId}`);
        }
    } catch (error) {
        // Silently fail
    }
};

export const useFavorites = () => {
    const { user, loading: authLoading } = useAuth();
    const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
    const [loadedFor, setLoadedFor] = useState<string | null>(null);
    const { toast } = useToast();
    const { t } = useLanguage();

    useEffect(() => {
        if (!user?.uid) {
            Promise.resolve().then(() => {
                startTransition(() => setFavoriteIds([]));
            });
            return;
        }

        // Check for localStorage favorites and migrate them
        const localFavorites = getFavoritesFromStorage(user.uid);
        if (localFavorites.length > 0) {
            migrateFavoritesToFirestore(user.uid, localFavorites);
        }

        // Set up real-time listener for Firestore favorites
        const userFavoritesRef = doc(db, 'favorites', user.uid);

        const unsubscribe = onSnapshot(
            userFavoritesRef,
            (docSnapshot) => {
                setLoadedFor(user.uid);
                if (docSnapshot.exists()) {
                    const data = docSnapshot.data();
                    setFavoriteIds(data.videoIds || []);
                } else {
                    // Document doesn't exist yet, initialize with empty array
                    setFavoriteIds([]);
                    // Optionally create the document
                    setDoc(userFavoritesRef, {
                        videoIds: [],
                        updatedAt: new Date().toISOString(),
                    }).catch(() => {
                        // Silently fail
                    });
                }
            },
            () => {
                // Fallback to empty array on error
                setFavoriteIds([]);
                setLoadedFor(user.uid);
            }
        );

        return () => unsubscribe();
    }, [user?.uid]);

  const isFavorite = useCallback(
    (videoId: string) => favoriteIds.includes(videoId),
    [favoriteIds]
  );

  const toggleFavorite = async (video: Video) => {
    if (!user) {
        track('favorite_login_required', { tweet_id: video.tweet_id });
        toast({
            title: t.favorites.loginRequired,
            description: t.favorites.loginRequiredDescription,
            variant: "destructive",
        });
        return;
    }

    const userFavoritesRef = doc(db, 'favorites', user.uid);
    const localIsFavorite = favoriteIds.includes(video.id);

    // Optimistic UI update
    setFavoriteIds(localIsFavorite
      ? favoriteIds.filter((id) => id !== video.id)
      : [...favoriteIds, video.id]);

    try {
        // Check if document exists first
        const docSnap = await getDoc(userFavoritesRef);
        // Toggle relative to the stored state so a click before the first snapshot can't invert intent
        const storedIds: string[] = docSnap.exists() ? (docSnap.data().videoIds || []) : [];
        const isCurrentlyFavorite = storedIds.includes(video.id);
        
        if (!docSnap.exists()) {
            // Create new document
            await setDoc(userFavoritesRef, {
                videoIds: [video.id],
                updatedAt: new Date().toISOString()
            });
        } else {
            // Update existing document
            if (isCurrentlyFavorite) {
                await updateDoc(userFavoritesRef, {
                    videoIds: arrayRemove(video.id),
                    updatedAt: new Date().toISOString()
                });
            } else {
                await updateDoc(userFavoritesRef, {
                    videoIds: arrayUnion(video.id),
                    updatedAt: new Date().toISOString()
                });
            }
        }
        
        toast({
            title: isCurrentlyFavorite ? t.favorites.removed : t.favorites.added,
            description: (isCurrentlyFavorite ? t.favorites.removedDescription : t.favorites.addedDescription)
                .replace('{title}', () => video.title),
        });
    } catch (error) {
        // Revert optimistic update on error
        setFavoriteIds(favoriteIds);
        toast({
            title: t.favorites.errorTitle,
            description: t.favorites.errorDescription,
            variant: "destructive",
        });
    }
  };

  const getFavoriteVideos = useCallback(async () => {
    if (!user) return [];
    
    const allFavs = await Promise.all(
        favoriteIds.map(id => getVideoDetailsAction(id).catch(() => null))
    );
    return allFavs.filter(Boolean) as Video[];
  }, [user, favoriteIds]);

  const favoritesLoaded = !!user?.uid && loadedFor === user.uid;
  // True while auth or a signed-in user's favorites are still loading (also during SSR)
  const favoritesPending = authLoading || (!!user?.uid && loadedFor !== user.uid);

  return { favoriteIds, favoritesLoaded, favoritesPending, isFavorite, toggleFavorite, getFavoriteVideos };
};
