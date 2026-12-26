'use client';

import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectAuthEmulator, GoogleAuthProvider } from 'firebase/auth';
import { firebaseApp } from '@/lib/firebase-config';
import { auth } from '@/lib/firebase-auth';
export { auth };

export { firebaseApp };
export const db = getFirestore(firebaseApp);
export const googleProvider = new GoogleAuthProvider();

// Solo para pruebas locales con el simulador de Firebase. En Vercel no existe la variable.
if (process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === '1' && !(globalThis as { __emulador?: boolean }).__emulador) {
  (globalThis as { __emulador?: boolean }).__emulador = true;
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
