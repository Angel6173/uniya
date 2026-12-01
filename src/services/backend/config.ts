// ¿De dónde salen los datos?
// - 'firebase': Firestore + Firebase Authentication (Fase 2). Se activa solo si están las variables
//   VITE_FIREBASE_* (en `.env.local` para desarrollo y en Netlify → "Environment variables" para producción).
// - 'local': datos de ejemplo guardados en este navegador (como en la Fase 1). Sirve sin internet
//   y como plan B en la feria. Se puede forzar con VITE_MODO_DATOS=local.

const env = import.meta.env;

export const FIREBASE_CONFIG = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

const hayFirebase = !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.appId);

export const MODO: 'firebase' | 'local' = hayFirebase && env.VITE_MODO_DATOS !== 'local' ? 'firebase' : 'local';
