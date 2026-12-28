'use client';

import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { firebaseApp } from '@/lib/firebase-config';

export const auth = getAuth(firebaseApp);

// Solo para pruebas locales con el simulador de Firebase. En Vercel no existe la variable.
if (process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === '1' && !auth.emulatorConfig) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}
