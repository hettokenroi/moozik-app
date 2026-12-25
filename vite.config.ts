import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const NEED = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID'];

export default defineConfig(({ mode, isPreview }) => {
  // The "demo" mode uses the Firebase emulators, so it needs no settings.
  if (mode !== 'demo' && !isPreview) {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const missing = NEED.filter((k) => !env[k]);
    if (missing.length) throw new Error(`Missing ${missing.join(', ')}.\nCopy .env.example to .env.local and fill in your own Firebase project, or run "npm run local" to try the app without Firebase.`);
  }
  return {
    base: './',
    plugins: [react()],
    server: { port: 5143, strictPort: true },
    preview: { port: 5144, strictPort: true },
    build: {
      chunkSizeWarningLimit: 700,
      rolldownOptions: {
        output: {
          // Keeps libraries in separate files, so an app update only downloads the small part that changed.
          codeSplitting: {
            groups: [
              { name: 'firestore', test: /node_modules[\\/]@firebase[\\/](firestore|webchannel-wrapper)/ },
              { name: 'firebase', test: /node_modules[\\/](@firebase|firebase|idb)[\\/]/ },
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            ],
          },
        },
      },
    },
  };
});
