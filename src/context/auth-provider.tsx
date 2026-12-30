
"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { 
    auth, 
    GoogleAuthProvider, 
} from '@/lib/firebase';
import { 
    onIdTokenChanged,
    signInWithPopup,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    updateProfile,
    getAdditionalUserInfo,
    User as FirebaseUser
} from 'firebase/auth';
import type { User } from '@/lib/types';
import { syncAnalyticsIdentity, track } from '@/lib/analytics';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signUp: (email: string, password: string, nickname: string) => Promise<void>;
  logIn: (email: string, password: string) => Promise<void>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminUid, setAdminUid] = useState<string | null>(null);

  useEffect(() => {
    let revision = 0;
    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
        const currentRevision = ++revision;
        setAdminUid(null);
        setLoading(true);
        if (firebaseUser) {
            const { uid, email, displayName, photoURL } = firebaseUser;
            const profileData: User = {
                uid,
                email,
                nickname: displayName,
                photoURL,
                isAnonymous: firebaseUser.isAnonymous
            };
            setUser(profileData);
            localStorage.setItem('tepki_user', JSON.stringify(profileData));
            try {
                const token = await firebaseUser.getIdTokenResult();
                if (currentRevision === revision && token.claims.admin === true) {
                    setAdminUid(uid);
                }
            } catch (error) {
                console.error('Unable to verify administrator permissions', error);
            }
        } else {
            setUser(null);
            localStorage.removeItem('tepki_user');
        }
        if (currentRevision === revision) setLoading(false);
    });

    // Cleanup subscription on unmount
    return () => { revision++; unsubscribe(); };
  }, []);

  const handleAuthSuccess = (firebaseUser: FirebaseUser, nickname?: string) => {
    const profileData: User = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        nickname: nickname || firebaseUser.displayName,
        photoURL: firebaseUser.photoURL,
        isAnonymous: firebaseUser.isAnonymous,
    };
    setUser(profileData);
    localStorage.setItem('tepki_user', JSON.stringify(profileData));
    window.dispatchEvent(new Event('storage'));
  };

  const signInWithGoogle = async () => {
    try {
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        handleAuthSuccess(result.user);
        syncAnalyticsIdentity(result.user.uid, false);
        track(getAdditionalUserInfo(result)?.isNewUser ? 'signup' : 'login', { source: 'google' });
    } catch (error) {
        throw error;
    }
  };

  const signUp = async (email: string, password: string, nickname: string) => {
    try {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(result.user, { displayName: nickname });
        handleAuthSuccess(result.user, nickname);
        syncAnalyticsIdentity(result.user.uid, false);
        track('signup', { source: 'email' });
    } catch (error) {
        throw error;
    }
  };

  const logIn = async (email: string, password: string) => {
    try {
        const result = await signInWithEmailAndPassword(auth, email, password);
        // The token listener updates the profile and permissions.
        syncAnalyticsIdentity(result.user.uid, false);
        track('login', { source: 'email' });
    } catch (error) {
        throw error;
    }
  };

  const logOut = async () => {
    track('logout');
    await signOut(auth);
    syncAnalyticsIdentity(null, false);
    // The token listener clears the profile and permissions.
  };

  const isAdmin = !loading && user !== null && adminUid === user.uid;
  const value = { user, loading, isAdmin, signInWithGoogle, signUp, logIn, logOut };

  // Render children immediately so pages are server-rendered (and notFound() yields a real 404);
  // auth-dependent consumers gate on `loading` themselves.
  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
