import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, initializeFirestore, Firestore, FirestoreSettings } from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';

/**
 * Configuração Oficial do Firebase MARQEI Web
 * Extraída diretamente do console oficial do projeto:
 * - Projeto: gen-lang-client-0250943385
 * - Database ID: ai-studio-android-painelde-34187ec9-e7b2-4f29-94d8-800cab9266f7
 * - Região: us-west2
 */

export const MARQEI_FIREBASE_CONSTANTS = {
  projectId: 'gen-lang-client-0250943385',
  databaseId: 'ai-studio-android-painelde-34187ec9-e7b2-4f29-94d8-800cab9266f7',
  region: 'us-west2',
  authDomain: 'gen-lang-client-0250943385.firebaseapp.com',
  storageBucket: 'gen-lang-client-0250943385.firebasestorage.app',
  messagingSenderId: '234906290375',
  appId: '1:234906290375:web:64f0f3cf29c449b48a96e2',
  apiKey: 'AIzaSyCxNN9Di2S_v5bb0eRZjKrIKEiJFh7-eJI'
};

export const getFirebaseConfig = () => {
  return {
    apiKey: MARQEI_FIREBASE_CONSTANTS.apiKey,
    authDomain: MARQEI_FIREBASE_CONSTANTS.authDomain,
    projectId: MARQEI_FIREBASE_CONSTANTS.projectId,
    storageBucket: MARQEI_FIREBASE_CONSTANTS.storageBucket,
    messagingSenderId: MARQEI_FIREBASE_CONSTANTS.messagingSenderId,
    appId: MARQEI_FIREBASE_CONSTANTS.appId,
  };
};

let app: FirebaseApp | null = null;
let firestore: Firestore | null = null;
let auth: Auth | null = null;

export const initializeMarqeiFirebase = (): {
  app: FirebaseApp | null;
  db: Firestore | null;
  auth: Auth | null;
  isConfigured: boolean;
} => {
  const config = getFirebaseConfig();

  try {
    if (!getApps().length) {
      app = initializeApp(config);
    } else {
      app = getApps()[0];
    }

    if (!firestore) {
      try {
        firestore = initializeFirestore(
          app,
          {
            experimentalAutoDetectLongPolling: true,
            useFetchStreams: false
          } as FirestoreSettings,
          MARQEI_FIREBASE_CONSTANTS.databaseId
        );
      } catch {
        firestore = getFirestore(app, MARQEI_FIREBASE_CONSTANTS.databaseId);
      }
    }

    if (!auth) {
      auth = getAuth(app);
    }

    return { app, db: firestore, auth, isConfigured: true };
  } catch (error) {
    console.warn('Erro ao inicializar Firebase oficial:', error);
    return { app: null, db: null, auth: null, isConfigured: false };
  }
};
