// The Firebase settings come from .env.local, so everyone uses their own project. See .env.example for a template.
const env = import.meta.env;

export const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  appId: env.VITE_FIREBASE_APP_ID,
};

/** The Facebook button only shows once it is turned on in Firebase > Authentication. */
export const social = { google: true, facebook: env.MODE === 'demo' || env.VITE_FACEBOOK === 'true' };
