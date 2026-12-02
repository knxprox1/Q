import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

export type CloudAuthProviderKind = 'google' | 'apple' | 'email';

export interface AuthProviderAdapter {
  readonly kind: CloudAuthProviderKind;
  getCurrentUser: () => User | null;
  onAuthChange: (listener: (user: User | null) => void) => () => void;
  consumeRedirectResult: () => Promise<User | null>;
  signInWithPopup: () => Promise<User>;
  signInWithRedirect: () => Promise<void>;
  signOut: () => Promise<void>;
}

export function createFirebaseGoogleAuthAdapter(): AuthProviderAdapter {
  return {
    kind: 'google',
    getCurrentUser: () => auth.currentUser,
    onAuthChange: (listener) => onAuthStateChanged(auth, listener),
    consumeRedirectResult: async () => {
      const result = await getRedirectResult(auth);
      return result?.user ?? null;
    },
    signInWithPopup: async () => {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    },
    signInWithRedirect: async () => {
      await signInWithRedirect(auth, googleProvider);
    },
    signOut: async () => {
      await signOut(auth);
    },
  };
}

export const defaultAuthAdapter: AuthProviderAdapter = createFirebaseGoogleAuthAdapter();
