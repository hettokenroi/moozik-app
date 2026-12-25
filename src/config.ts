// Cấu hình Firebase đọc từ file .env.local, mỗi người dùng project của mình. Mẫu nằm ở .env.example.
const env = import.meta.env;

export const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  appId: env.VITE_FIREBASE_APP_ID,
};

/** Nút Facebook chỉ hiện sau khi đã bật trong Firebase > Authentication. */
export const social = { google: true, facebook: env.MODE === 'thu' || env.VITE_FACEBOOK === 'true' };
