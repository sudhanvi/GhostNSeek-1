
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from 'firebase-admin/storage';

const bucketName = process.env.FIREBASE_STORAGE_BUCKET || 'ghost-n-seek-f67nl.appspot.com';

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
    storageBucket: bucketName,
  });
}

const auth = admin.auth();
const db = getFirestore();
const storage = getStorage();

export { auth, db, storage };
