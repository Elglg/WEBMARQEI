import {
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { initializeMarqeiFirebase } from '../firebase/config';

export class AuthService {
  public static subscribeToAuthState(callback: (user: FirebaseUser | null) => void) {
    const { auth, isConfigured } = initializeMarqeiFirebase();
    if (!isConfigured || !auth) {
      callback(null);
      return () => {};
    }

    return onAuthStateChanged(auth, callback);
  }

  public static async loginWithGoogle(): Promise<FirebaseUser> {
    const { auth, isConfigured } = initializeMarqeiFirebase();
    if (!isConfigured || !auth) {
      throw new Error('Serviço de autenticação indisponível no momento.');
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({
      prompt: 'select_account'
    });
    const cred = await signInWithPopup(auth, provider);
    return cred.user;
  }

  public static async logout(): Promise<void> {
    const { auth, isConfigured } = initializeMarqeiFirebase();
    if (isConfigured && auth) {
      await signOut(auth);
    }
  }
}
