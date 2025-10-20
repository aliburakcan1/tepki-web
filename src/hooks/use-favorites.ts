
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useToast } from "@/hooks/use-toast";
import type { Video } from '@/lib/types';
import { useAuth } from '@/context/auth-provider';
import { getVideoDetails } from '@/lib/api';

const getFavoritesFromStorage = (userId: string | undefined): string[] => {
    if (typeof window === 'undefined' || !userId) return [];
    const favorites = localStorage.getItem(`favorites_${userId}`);
    return favorites ? JSON.parse(favorites) : [];
};

const setFavoritesInStorage = (userId: string | undefined, favorites: string[]) => {
    if (typeof window === 'undefined' || !userId) return;
    localStorage.setItem(`favorites_${userId}`, JSON.stringify(favorites));
};

export const useFavorites = () => {
  const { user } = useAuth();
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    setFavoriteIds(getFavoritesFromStorage(user?.uid));
  }, [user]);

  const isFavorite = useCallback(
    (videoId: string) => favoriteIds.includes(videoId),
    [favoriteIds]
  );

  const toggleFavorite = (video: Video) => {
    if (!user) {
        toast({
            title: "Login Required",
            description: "You need to be logged in to add videos to your favorites.",
            variant: "destructive",
        });
        return;
    }

    const currentFavorites = getFavoritesFromStorage(user.uid);
    const isCurrentlyFavorite = currentFavorites.includes(video.id);

    // Optimistic UI update
    const newFavorites = isCurrentlyFavorite
      ? currentFavorites.filter((id) => id !== video.id)
      : [...currentFavorites, video.id];
    
    setFavoriteIds(newFavorites);
    setFavoritesInStorage(user.uid, newFavorites);
    
    toast({
        title: isCurrentlyFavorite ? "Removed from Favorites" : "Added to Favorites",
        description: `"${video.title}" has been ${isCurrentlyFavorite ? 'removed from' : 'added to'} your favorites.`,
    });
  };

  const getFavoriteVideos = useCallback(async () => {
    if (!user) return [];
    
    const allFavs = await Promise.all(
        favoriteIds.map(id => getVideoDetails(id))
    );
    return allFavs.filter(Boolean) as Video[];
  }, [user, favoriteIds]);

  return { favoriteIds, isFavorite, toggleFavorite, getFavoriteVideos };
};
