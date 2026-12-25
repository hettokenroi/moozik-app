import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth,
} from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { config } from './config';

/** `npm run local` chạy với Firebase giả lập ngay trên máy, không đụng tới dữ liệu thật. */
const local = import.meta.env.MODE === 'thu';

const app = initializeApp(local ? { apiKey: 'demo', projectId: 'demo-music143', storageBucket: 'demo-music143.appspot.com', authDomain: 'localhost' } : config);

export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});
auth.languageCode = 'vi';

// Bộ nhớ đệm giúp app mở được khi mất mạng. Thay đổi lúc đó được giữ lại và gửi lên khi có mạng.
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
export const storage = getStorage(app);

if (local) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8180);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
}
