
import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Initialize Firebase only if the config is valid
const app =
  !getApps().length && firebaseConfig.projectId && firebaseConfig.apiKey
    ? initializeApp(firebaseConfig)
    : getApps().length
      ? getApp()
      : null;

const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;

// Throw an error if Firebase is not configured, to make debugging easier.
if (!app) {
  throw new Error("Firebase has not been configured. Please check your .env file.");
}

export { app, auth, db, signInAnonymously };
