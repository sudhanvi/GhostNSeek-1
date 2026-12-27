
"use client";

import { auth, signInAnonymously } from "@/lib/firebase";
import { onAuthStateChanged, User } from "firebase/auth";
import React, { createContext, useContext, useEffect, useState } from "react";
import { GhostIcon } from "./icons";

type AppContextType = {
  user: User | null;
  loading: boolean;
};

const AppContext = createContext<AppContextType>({
  user: null,
  loading: true,
});

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth) {
        console.error("Firebase Auth is not initialized. Check your .env file.");
        setLoading(false);
        return;
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        setLoading(false);
      } else {
        signInAnonymously(auth).catch((error) => {
          console.error("Anonymous sign-in failed", error);
          setLoading(false);
        });
      }
    });

    return unsubscribe;
  }, []);
  
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <GhostIcon className="w-24 h-24 animate-bounce" />
        <p className="mt-4 text-lg font-headline">Summoning a ghost...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-center">
        <GhostIcon className="w-24 h-24 text-destructive" />
        <h1 className="mt-4 text-2xl font-headline">Authentication Failed</h1>
        <p className="max-w-md text-white/70">Could not connect to Firebase. Please ensure your environment variables (`.env` file) are set up correctly.</p>
      </div>
    )
  }

  return (
    <AppContext.Provider value={{ user, loading }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => {
  return useContext(AppContext);
};
