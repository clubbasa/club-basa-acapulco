'use client';
import {signOut} from 'firebase/auth';
import {auth} from '@/lib/firebase-auth';

export function LogoutButton() {
  return (
    <button type="button" onClick={async () => { await signOut(auth); window.location.assign('/login'); }} className="mt-8 min-h-11 rounded-full bg-oat px-6 py-3 font-bold text-toast">
      Cerrar sesión
    </button>
  );
}
