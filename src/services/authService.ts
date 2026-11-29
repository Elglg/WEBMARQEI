import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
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

  public static async loginWithEmail(email: string, password: string): Promise<FirebaseUser> {
    const { auth, isConfigured } = initializeMarqeiFirebase();
    if (!isConfigured || !auth) {
      throw new Error(
        'A chave de API do Firebase ainda não foi configurada. Insira sua Web API Key para conectar à sua conta real.'
      );
    }

    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  }

  public static async loginWithGoogle(): Promise<FirebaseUser> {
    const { auth, isConfigured } = initializeMarqeiFirebase();
    if (!isConfigured || !auth) {
      throw new Error(
        'A chave de API do Firebase ainda não foi configurada. Insira sua Web API Key para conectar à sua conta real.'
      );
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({
      prompt: 'select_account'
    });
    const cred = await signInWithPopup(auth, provider);
    return cred.user;
  }

  public static async registerWithEmail(
    email: string,
    password: string
  ): Promise<FirebaseUser> {
    const { auth, isConfigured } = initializeMarqeiFirebase();
    if (!isConfigured || !auth) {
      throw new Error('Firebase não configurado.');
    }

    const cred = await createUserWithEmailAndPassword(auth, email, password);
    return cred.user;
  }

  public static async resetPassword(email: string): Promise<void> {
    const { auth, isConfigured } = initializeMarqeiFirebase();
    if (!isConfigured || !auth) {
      throw new Error('Firebase não configurado.');
    }

    await sendPasswordResetEmail(auth, email);
  }

  public static async logout(): Promise<void> {
    const { auth, isConfigured } = initializeMarqeiFirebase();
    if (isConfigured && auth) {
      await signOut(auth);
    }
  }
}
