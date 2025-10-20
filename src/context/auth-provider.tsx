
"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { 
    auth, 
    GoogleAuthProvider, 
} from '@/lib/firebase';
import { 
    onAuthStateChanged,
    signInWithPopup,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    updateProfile,
    User as FirebaseUser
} from 'firebase/auth';
import type { User } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signUp: (email: string, password: string, nickname: string) => Promise<void>;
  logIn: (email: string, password: string) => Promise<void>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
        if (firebaseUser) {
            const { uid, email, displayName, photoURL } = firebaseUser;
            const profileData: User = {
                uid,
                email,
                nickname: displayName,
                photoURL
            };
            setUser(profileData);
            localStorage.setItem('xplorer_user', JSON.stringify(profileData));
        } else {
            setUser(null);
            localStorage.removeItem('xplorer_user');
        }
        setLoading(false);
    });

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, []);

  const handleAuthSuccess = (firebaseUser: FirebaseUser, nickname?: string) => {
    const profileData: User = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        nickname: nickname || firebaseUser.displayName,
        photoURL: firebaseUser.photoURL,
    };
    setUser(profileData);
    localStorage.setItem('xplorer_user', JSON.stringify(profileData));
    window.dispatchEvent(new Event('storage'));
  };

  const signInWithGoogle = async () => {
    try {
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        handleAuthSuccess(result.user);
    } catch (error) {
        console.error("Google sign-in error", error);
        throw error;
    }
  };

  const signUp = async (email: string, password: string, nickname: string) => {
    try {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(result.user, { displayName: nickname });
        handleAuthSuccess(result.user, nickname);
    } catch (error) {
        console.error("Signup error", error);
        throw error;
    }
  };

  const logIn = async (email: string, password: string) => {
    try {
        const result = await signInWithEmailAndPassword(auth, email, password);
        // The onAuthStateChanged listener will handle setting the user state.
    } catch (error) {
        console.error("Login error", error);
        throw error;
    }
  };

  const logOut = async () => {
    await signOut(auth);
    // The onAuthStateChanged listener will handle clearing the user state.
  };

  const value = { user, loading, signInWithGoogle, signUp, logIn, logOut };

  return (
    <AuthContext.Provider value={value}>
      {loading ? <LoadingScreen /> : children}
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

const LoadingScreen = () => (
    <div className="w-full h-screen flex items-center justify-center bg-background">
        <div className="w-full max-w-md p-8 space-y-4">
            <Skeleton className="h-12 w-1/2 mx-auto" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-10 w-full mt-4" />
        </div>
    </div>
)
