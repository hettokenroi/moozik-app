import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const NEED = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID'];

export default defineConfig(({ mode, isPreview }) => {
  // Chế độ "thu" dùng Firebase giả lập nên không cần cấu hình gì.
  if (mode !== 'thu' && !isPreview) {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const missing = NEED.filter((k) => !env[k]);
    if (missing.length) throw new Error(`Thiếu ${missing.join(', ')}.\nChép .env.example thành .env.local rồi điền thông tin project Firebase của bạn, hoặc chạy "npm run local" để thử mà không cần Firebase.`);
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
          // Tách thư viện ra riêng: sửa app thì người dùng chỉ tải lại phần nhỏ vừa đổi.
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
