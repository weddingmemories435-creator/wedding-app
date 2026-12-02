import {
  initializeApp,
  applicationDefault,
  cert,
  getApps
} from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

function crearCredencial() {
  // En Render: pegar el contenido completo del JSON de la cuenta de servicio
  // en la variable de entorno FIREBASE_SERVICE_ACCOUNT.
  const json = process.env.FIREBASE_SERVICE_ACCOUNT;

  if (json) {
    return cert(JSON.parse(json));
  }

  // En tu PC: usa GOOGLE_APPLICATION_CREDENTIALS apuntando al archivo JSON.
  return applicationDefault();
}

const app = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: crearCredencial(),
      projectId: process.env.FIREBASE_PROJECT_ID
    });

export const db = getFirestore(app);
export const adminAuth = getAuth(app);
