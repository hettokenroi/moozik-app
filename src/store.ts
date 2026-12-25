// Toàn bộ dữ liệu của app. Đọc từ Firestore theo thời gian thực, nên đổi ở máy này thì máy kia thấy ngay.
import {
  createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, FacebookAuthProvider, GoogleAuthProvider, linkWithPopup,
  onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, sendEmailVerification, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut, unlink, updatePassword, verifyBeforeUpdateEmail, type User as FireUser,
} from 'firebase/auth';
import {
  arrayRemove, arrayUnion, collection, deleteDoc, doc, FieldPath, getDoc, getDocs, increment, limit, onSnapshot, orderBy, query, setDoc,
  updateDoc, writeBatch, type DocumentData,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref as fileRef, uploadBytesResumable } from 'firebase/storage';
import { useSyncExternalStore } from 'react';
import { albums, catalog, paletteFor } from './catalog';
import { deleteSong, putSong, readSong, songIds } from './db';
import { analyse, deviceName, randomId, squarePhoto } from './device';
import { auth, db, storage } from './firebase';
import type { Last, Notice, Playlist, Song, Social, User, UserData } from './types';

type Theme = 'dark' | 'light';

export interface State {
  phase: 'loading' | 'out' | 'in';
  user: User | null;
  /** Được đưa nhạc vào kho chung. */
  admin: boolean;
  data: UserData;
  mine: Song[];
  /** Bài tự thêm có file nằm trên máy này. */
  here: Set<string>;
  shared: Song[];
  notices: Notice[];
  stats: { plays: Record<string, number>; likes: Record<string, number> };
  /** Phần trăm đã tải lên của từng bài. */
  uploading: Record<string, number>;
  theme: Theme;
  toast: { text: string; key: number } | null;
}

const blank = (): UserData => ({ likes: [], saved: [], playlists: [], plays: {}, recent: [], places: [], last: null, shuffle: false, repeat: 'off', seen: 0 });
const signedOut = { user: null, admin: false, data: blank(), mine: [], here: new Set<string>(), shared: [], notices: [], uploading: {} };

let state: State = {
  ...signedOut, phase: 'loading', stats: { plays: {}, likes: {} }, toast: null,
  theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
};

const subs = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  subs.forEach((f) => f());
};
export const getState = () => state;
export const useStore = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), getState);
export const useUser = () => useStore().user;

let toastKey = 0;
let toastTimer = 0;
export function toast(text: string) {
  clearTimeout(toastTimer);
  set({ toast: { text, key: ++toastKey } });
  toastTimer = window.setTimeout(() => set({ toast: null }), 4000);
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('m143.theme', JSON.stringify(theme));
  } catch { /* chế độ ẩn danh không cho lưu */ }
  set({ theme });
}

window.addEventListener('offline', () => state.user && toast('Mất mạng. Thay đổi của bạn sẽ được lưu khi có mạng lại.'));

/* ---------- Đọc dữ liệu ---------- */

let stop: (() => void)[] = [];
let newName = '';

const me = () => auth.currentUser!;
const userDoc = (uid = me().uid) => doc(db, 'users', uid);
const under = (name: 'playlists' | 'songs' | 'notices', id: string) => doc(db, 'users', me().uid, name, id);

const profile = (u: FireUser, d?: DocumentData): User => {
  const ids = u.providerData.map((p) => p.providerId);
  return {
    id: u.uid, name: d?.name ?? u.displayName ?? 'Bạn', email: u.email, verified: u.emailVerified, photo: d?.photo ?? null,
    hasPassword: ids.includes('password'),
    linked: (['google', 'facebook'] as const).filter((p) => ids.includes(`${p}.com`)),
  };
};

const lastKey = (uid: string) => `m143.last.${uid}`;
function localLast(uid: string): Last | null {
  try {
    return JSON.parse(localStorage.getItem(lastKey(uid)) ?? 'null');
  } catch {
    return null;
  }
}

async function createProfile(u: FireUser) {
  const now = Date.now();
  const name = (newName || u.displayName || u.email?.split('@')[0] || 'Bạn mới').trim().slice(0, 60);
  newName = '';
  const batch = writeBatch(db);
  batch.set(userDoc(u.uid), {
    name, photo: null, likes: [], saved: [], plays: {}, recent: [], places: [], last: null, shuffle: false, repeat: 'off',
    seen: now - 1, devices: [deviceName()], uploads: [], created: now,
  });
  batch.set(doc(db, 'users', u.uid, 'notices', randomId()), { kind: 'welcome', detail: '', at: now });
  await batch.commit();
}

function open(u: FireUser) {
  let creating = false;
  let first = true;
  const live = () => auth.currentUser?.uid === u.uid;
  const lost = (e: Error) => {
    console.error(e);
    if (live()) toast('Không đọc được dữ liệu từ Firebase. Kiểm tra mạng rồi tải lại trang.');
  };
  // Mất mạng ngay lần đầu trên máy này: vẫn cho vào app để nghe nhạc có sẵn.
  const late = window.setTimeout(() => live() && state.phase === 'loading' && set({ phase: 'in', user: profile(u) }), 6000);

  stop = [
    () => clearTimeout(late),
    onSnapshot(userDoc(u.uid), (snap) => {
      const d = snap.data();
      if (!d) {
        if (snap.metadata.fromCache || creating) return;
        creating = true;
        createProfile(u).catch(lost);
        return;
      }
      const local = localLast(u.uid);
      const last = local && local.when > (d.last?.when ?? 0) ? local : (d.last as Last | null);
      set({
        phase: 'in',
        user: profile(u, d),
        data: {
          ...state.data, likes: [...d.likes].reverse(), saved: [...d.saved].reverse(), plays: d.plays, recent: d.recent, places: d.places,
          last, shuffle: d.shuffle, repeat: d.repeat, seen: d.seen,
        },
      });
      if (first) {
        first = false;
        const name = deviceName();
        if (!d.devices.includes(name)) {
          const batch = writeBatch(db);
          batch.update(userDoc(u.uid), { devices: arrayUnion(name) });
          batch.set(doc(db, 'users', u.uid, 'notices', randomId()), { kind: 'login', detail: name, at: Date.now() });
          batch.commit().catch(lost);
        }
      }
    }, lost),
    onSnapshot(query(collection(db, 'users', u.uid, 'playlists'), orderBy('at', 'desc')), (s) =>
      set({ data: { ...state.data, playlists: s.docs.map((x) => ({ id: x.id, ...x.data() }) as Playlist) } }), lost),
    onSnapshot(query(collection(db, 'users', u.uid, 'songs'), orderBy('at')), { includeMetadataChanges: true }, (s) => {
      set({ mine: s.docs.map((x) => ({ id: x.id, mine: true, ...x.data() }) as Song) });
      // Storage chỉ nhận file khi Firestore đã ghi nhận bài, nên đợi máy chủ xác nhận rồi mới tải lên.
      if (!s.metadata.hasPendingWrites) void resumeUploads();
    }, lost),
    onSnapshot(query(collection(db, 'users', u.uid, 'notices'), orderBy('at', 'desc'), limit(40)), (s) =>
      set({ notices: s.docs.map((x) => ({ id: x.id, ...x.data() }) as Notice) }), lost),
    onSnapshot(query(collection(db, 'songs'), orderBy('at', 'desc')), (s) =>
      set({ shared: s.docs.map((x) => ({ id: x.id, shared: true, ...x.data() }) as Song) }), lost),
  ];
  songIds(u.uid).then((ids) => live() && set({ here: new Set([...ids, ...state.here]) }), console.error);
  getDoc(doc(db, 'admins', u.uid)).then((s) => live() && set({ admin: s.exists() }), () => {});
  getDocs(collection(db, 'stats')).then((s) => {
    const stats: State['stats'] = { plays: {}, likes: {} };
    s.forEach((x) => {
      stats.plays[x.id] = x.data().plays ?? 0;
      stats.likes[x.id] = x.data().likes ?? 0;
    });
    set({ stats });
  }, () => {});
}

onAuthStateChanged(auth, (u) => {
  stop.forEach((f) => f());
  stop = [];
  urls.clear();
  if (u) {
    set({ ...signedOut, phase: 'loading' });
    open(u);
  } else set({ ...signedOut, phase: 'out' });
});

/* ---------- Tài khoản ---------- */

export type Fail = { field: 'name' | 'email' | 'password' | 'old' | 'form'; text: string };

const checkName = (name: string): Fail | null =>
  name.trim().length < 2 ? { field: 'name', text: 'Tên cần ít nhất 2 ký tự.' } : null;
const checkEmail = (email: string): Fail | null =>
  /^\S+@\S+\.\S+$/.test(email.trim()) ? null : { field: 'email', text: 'Email chưa đúng, ví dụ: ten@gmail.com.' };
const checkPassword = (p: string): Fail | null =>
  p.length >= 6 ? null : { field: 'password', text: 'Mật khẩu cần ít nhất 6 ký tự.' };

/** Đổi mã lỗi của Firebase thành câu người dùng hiểu được. */
function explain(e: unknown, passwordField: Fail['field'] = 'password'): Fail {
  const code = (e as { code?: string }).code ?? '';
  const say = (field: Fail['field'], text: string): Fail => ({ field, text });
  switch (code) {
    case 'auth/email-already-in-use': return say('email', 'Email này đã có tài khoản. Hãy đăng nhập.');
    case 'auth/invalid-email': return say('email', 'Email chưa đúng, ví dụ: ten@gmail.com.');
    case 'auth/weak-password': return say('password', 'Mật khẩu này dễ đoán quá, thử mật khẩu dài hơn.');
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return say(passwordField, passwordField === 'old' ? 'Mật khẩu hiện tại chưa đúng.' : 'Email hoặc mật khẩu chưa đúng. Nếu bạn từng vào bằng Google, hãy bấm "Tiếp tục với Google".');
    case 'auth/too-many-requests': return say('form', 'Thử sai quá nhiều lần. Đợi vài phút rồi thử lại.');
    case 'auth/network-request-failed': return say('form', 'Không có mạng. Kiểm tra kết nối rồi thử lại.');
    case 'auth/popup-blocked': return say('form', 'Trình duyệt chặn cửa sổ đăng nhập. Cho phép cửa sổ bật lên rồi thử lại.');
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled': return say('form', '');
    case 'auth/account-exists-with-different-credential': return say('form', 'Email này đã có tài khoản. Đăng nhập bằng cách cũ, rồi nối thêm trong Cài đặt.');
    case 'auth/credential-already-in-use': return say('form', 'Tài khoản này đã nối với một người dùng khác.');
    case 'auth/operation-not-allowed': return say('form', 'Cách đăng nhập này chưa được bật.');
    case 'auth/requires-recent-login': return say('form', 'Để an toàn, hãy đăng xuất, đăng nhập lại rồi thử lần nữa.');
    default:
      console.error(e);
      return say('form', 'Firebase đang gặp lỗi. Thử lại sau ít phút.');
  }
}
const attempt = async (fn: () => Promise<unknown>, passwordField?: Fail['field']): Promise<Fail | null> => {
  try {
    await fn();
    return null;
  } catch (e) {
    return explain(e, passwordField);
  }
};

const provider = (p: Social) => (p === 'google' ? new GoogleAuthProvider() : new FacebookAuthProvider());

export async function register(name: string, email: string, password: string) {
  const bad = checkName(name) ?? checkEmail(email) ?? checkPassword(password);
  if (bad) return bad;
  newName = name;
  const fail = await attempt(async () => {
    const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
    sendEmailVerification(user).catch(() => {});
  });
  if (fail) newName = '';
  return fail;
}

export async function login(email: string, password: string) {
  const bad = checkEmail(email) ?? (password ? null : { field: 'password' as const, text: 'Nhập mật khẩu.' });
  return bad ?? attempt(() => signInWithEmailAndPassword(auth, email.trim(), password));
}

export const loginWith = (p: Social) => attempt(() => signInWithPopup(auth, provider(p)));

export async function sendReset(email: string) {
  const bad = checkEmail(email);
  if (bad) return bad;
  const fail = await attempt(() => sendPasswordResetEmail(auth, email.trim()));
  // Không nói email nào có tài khoản, để người lạ không dò được.
  return fail?.text.startsWith('Email hoặc') ? null : fail;
}

export const resendVerification = () => attempt(() => sendEmailVerification(me()));

/** Người dùng bấm link trong thư ở tab khác, quay lại thì cập nhật. */
async function recheckEmail() {
  if (!auth.currentUser || state.user?.verified) return;
  await auth.currentUser.reload().catch(() => {});
  refreshUser();
}
const refreshUser = () => state.user && auth.currentUser && set({ user: profile(auth.currentUser, state.user) });
window.addEventListener('focus', () => void recheckEmail());

const prove = (password: string) => reauthenticateWithCredential(me(), EmailAuthProvider.credential(me().email!, password));
const tell = (kind: Notice['kind'], detail = '') => void setDoc(under('notices', randomId()), { kind, detail, at: Date.now() }).catch(console.error);

export async function changePassword(old: string, password: string) {
  const bad = checkPassword(password);
  if (bad) return bad;
  const has = state.user!.hasPassword;
  const fail = await attempt(async () => {
    if (has) await prove(old);
    try {
      await updatePassword(me(), password);
    } catch (e) {
      // Tài khoản Google đăng nhập đã lâu thì phải xác nhận lại bằng cửa sổ Google.
      if (has || (e as { code?: string }).code !== 'auth/requires-recent-login') throw e;
      await reauthenticateWithPopup(me(), provider(state.user!.linked[0]));
      await updatePassword(me(), password);
    }
  }, 'old');
  if (!fail) {
    tell('password');
    refreshUser();
  }
  return fail;
}

export async function rename(name: string) {
  const bad = checkName(name);
  if (!bad) save({ name: name.trim().slice(0, 60) });
  return bad;
}

export async function changeEmail(email: string, password: string) {
  const bad = checkEmail(email);
  if (bad) return bad;
  return attempt(async () => {
    await prove(password);
    await verifyBeforeUpdateEmail(me(), email.trim());
  }, 'old');
}

export async function link(p: Social) {
  const fail = await attempt(() => linkWithPopup(me(), provider(p)));
  if (!fail) {
    tell('linked', p);
    refreshUser();
  }
  return fail;
}
export async function unlinkSocial(p: Social) {
  const fail = await attempt(() => unlink(me(), `${p}.com`));
  if (!fail) refreshUser();
  return fail;
}

export async function setPhoto(file: File | null) {
  try {
    save({ photo: file ? await squarePhoto(file) : null });
    return true;
  } catch {
    toast('Không mở được ảnh này. Chọn ảnh JPG, PNG hoặc WebP khác.');
    return false;
  }
}

export const logout = () => signOut(auth);

export async function deleteAccount(password: string) {
  const u = me();
  return attempt(async () => {
    if (state.user!.hasPassword) await prove(password);
    else await reauthenticateWithPopup(u, provider(state.user!.linked[0]));
    const songs = state.mine;
    stop.forEach((f) => f());
    stop = [];
    for (const s of songs) {
      if (s.cloud) await deleteObject(fileRef(storage, path(s))).catch(() => {});
      await deleteSong(s.id).catch(() => {});
    }
    for (const name of ['songs', 'playlists', 'notices']) {
      const all = await getDocs(collection(db, 'users', u.uid, name));
      for (const d of all.docs) await deleteDoc(d.ref);
    }
    await deleteDoc(userDoc(u.uid));
    localStorage.removeItem(lastKey(u.uid));
    await deleteUser(u);
  }, 'old');
}

/* ---------- Ghi dữ liệu ---------- */

const refused = (e: unknown) => {
  console.error(e);
  toast('Firebase không nhận thay đổi vừa rồi. Tải lại trang rồi thử lại.');
};
const save = (fields: DocumentData) => {
  if (auth.currentUser) updateDoc(userDoc(), fields).catch(refused);
};

export const savePrefs = (v: Partial<Pick<UserData, 'shuffle' | 'repeat' | 'seen' | 'places' | 'recent'>>) => save(v);

export function saveLast(last: Omit<Last, 'when'>) {
  if (!auth.currentUser || state.phase !== 'in') return;
  const full = { ...last, list: last.list.slice(0, 500), when: Date.now() };
  // Đóng tab đột ngột thì Firestore có thể chưa kịp ghi, nên giữ thêm một bản trên máy.
  try {
    localStorage.setItem(lastKey(auth.currentUser.uid), JSON.stringify(full));
  } catch { /* chế độ ẩn danh không cho lưu */ }
  save({ last: full });
}

export function toggleLike(id: string) {
  const on = !state.data.likes.includes(id);
  const batch = writeBatch(db);
  batch.update(userDoc(), { likes: on ? arrayUnion(id) : arrayRemove(id) });
  if (!id.startsWith('mine-')) batch.set(doc(db, 'stats', id), { likes: increment(on ? 1 : -1) }, { merge: true });
  batch.commit().catch(refused);
  // Đổi ngay trên màn hình, để bấm nhanh hai lần vẫn tính đúng.
  set({ data: { ...state.data, likes: on ? [id, ...state.data.likes] : state.data.likes.filter((x) => x !== id) } });
  bump('likes', id, on ? 1 : -1);
}
/** Cộng ngay vào con số đang hiện, không phải đọc lại từ Firestore. */
const bump = (key: 'plays' | 'likes', id: string, by: number) =>
  set({ stats: { ...state.stats, [key]: { ...state.stats[key], [id]: Math.max(0, (state.stats[key][id] ?? 0) + by) } } });

/** Lưu album ("album:co-dien") hoặc theo dõi nghệ sĩ ("artist:erik-satie"). */
export const toggleSaved = (key: string) => save({ saved: state.data.saved.includes(key) ? arrayRemove(key) : arrayUnion(key) });

export function countPlay(id: string) {
  if (!auth.currentUser) return;
  const batch = writeBatch(db);
  batch.update(userDoc(), new FieldPath('plays', id), increment(1));
  if (!id.startsWith('mine-')) batch.set(doc(db, 'stats', id), { plays: increment(1) }, { merge: true });
  batch.commit().catch(console.error);
  bump('plays', id, 1);
}

export function createPlaylist(name: string, songs: string[] = []) {
  const list: Playlist = { id: randomId(), name: name.trim(), songs, at: Date.now() };
  const { id, ...rest } = list;
  setDoc(under('playlists', id), rest).catch(refused);
  // Hiện ngay để mở được trang playlist, không đợi Firestore báo lại.
  set({ data: { ...state.data, playlists: [list, ...state.data.playlists.filter((p) => p.id !== id)] } });
  return list;
}
const patchList = (id: string, v: DocumentData) => updateDoc(under('playlists', id), v).catch(refused);
export const renamePlaylist = (id: string, name: string) => patchList(id, { name: name.trim() });
export const addToPlaylist = (id: string, song: string) => patchList(id, { songs: arrayUnion(song) });
export const removeFromPlaylist = (id: string, song: string) => patchList(id, { songs: arrayRemove(song) });
export const deletePlaylist = (id: string) => deleteDoc(under('playlists', id)).catch(refused);

/* ---------- Bài hát ---------- */

export const allSongs = (s: State = state) => [...catalog, ...s.shared, ...s.mine];
export const findSong = (id: string) => catalog.find((x) => x.id === id) ?? state.shared.find((x) => x.id === id) ?? state.mine.find((x) => x.id === id);
/** Bài tự thêm mà chưa tải lên Firebase thì chỉ máy có file mới phát được. */
export const canPlay = (id: string) => {
  const s = findSong(id);
  return !!s && (!!s.src || !!s.cloud || state.here.has(id));
};
export const pickSongs = (ids: string[]) => ids.map(findSong).filter((x): x is Song => !!x);

const path = (s: Song) => (s.shared ? `library/${s.id}` : `music/${me().uid}/${s.id}`);
const urls = new Map<string, string>();

/** Địa chỉ nghe trực tiếp từ Firebase Storage. */
export async function songUrl(s: Song) {
  const known = urls.get(s.id);
  if (known) return known;
  const url = await getDownloadURL(fileRef(storage, path(s)));
  urls.set(s.id, url);
  return url;
}

/** Chưa bật Storage trong Firebase thì nhạc tự thêm chỉ nằm trên máy. */
export const canUpload = !!storage.app.options.storageBucket;
const busy = new Set<string>();
const progress = (id: string, pct: number | null) => {
  const { [id]: _old, ...rest } = state.uploading;
  set({ uploading: pct === null ? rest : { ...rest, [id]: pct } });
};

async function upload(song: Song, file: Blob) {
  if (busy.has(song.id)) return;
  busy.add(song.id);
  progress(song.id, 0);
  try {
    const task = uploadBytesResumable(fileRef(storage, path(song)), file, { contentType: file.type.startsWith('audio/') ? file.type : 'audio/mpeg' });
    task.on('state_changed', (s) => progress(song.id, Math.round((100 * s.bytesTransferred) / s.totalBytes)));
    await task;
    return true;
  } finally {
    busy.delete(song.id);
    progress(song.id, null);
  }
}

let warned = false;
/** Tải lên những bài còn nằm lại trên máy này, ví dụ vì lúc thêm bị mất mạng. */
async function resumeUploads() {
  const uid = auth.currentUser?.uid;
  if (!canUpload || !navigator.onLine) return;
  for (const s of state.mine.filter((x) => !x.cloud && !busy.has(x.id))) {
    const row = await readSong(s.id).catch(() => undefined);
    if (!row || auth.currentUser?.uid !== uid) continue;
    try {
      if (await upload(s, row.file)) await updateDoc(under('songs', s.id), { cloud: true });
    } catch (e) {
      console.error(e);
      if (!warned) toast('Chưa tải được nhạc lên Firebase. Bài vẫn nghe được trên máy này.');
      warned = true;
      return;
    }
  }
}
window.addEventListener('online', () => void resumeUploads());

const MAX_MB = 25;
export const MAX_SONGS = 100;

/** Thêm file nhạc: vào thư viện riêng, hoặc vào kho chung nếu là người quản lý. */
export async function importFiles(files: File[], shared = false) {
  const failed: string[] = [];
  let added = 0;
  for (const file of files) {
    try {
      if (file.size > MAX_MB * 1024 * 1024) throw new Error('to quá');
      if (!shared && state.mine.length >= MAX_SONGS) throw new Error('đầy');
      const { duration, peaks } = await analyse(file);
      const base = file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim() || file.name;
      const cut = base.indexOf(' - ');
      const fields = {
        title: (cut > 0 ? base.slice(cut + 3).trim() : base).slice(0, 200) || base,
        artist: (cut > 0 ? base.slice(0, cut).trim() : 'Chưa rõ nghệ sĩ').slice(0, 200),
        genre: 'other', colors: paletteFor(base), duration, peaks, size: file.size, at: Date.now(), cloud: shared,
      };
      if (shared) {
        const id = `chung-${randomId(6)}`;
        await upload({ id, shared, ...fields }, file);
        await setDoc(doc(db, 'songs', id), fields);
      } else {
        const id = `mine-${randomId(6)}`;
        await putSong({ id, mine: true, ...fields, owner: me().uid, file });
        set({ here: new Set([...state.here, id]) });
        const batch = writeBatch(db);
        batch.update(userDoc(), { uploads: arrayUnion(id) });
        batch.set(under('songs', id), fields);
        batch.commit().catch(refused);
      }
      added++;
    } catch (e) {
      console.error(file.name, e);
      failed.push(file.name);
    }
  }
  return { added, failed };
}

const songDoc = (s: Song) => (s.shared ? doc(db, 'songs', s.id) : under('songs', s.id));
export const editSong = (s: Song, patch: Pick<Song, 'title' | 'artist' | 'genre'>) => updateDoc(songDoc(s), patch).catch(refused);

export async function removeSong(s: Song) {
  const batch = writeBatch(db);
  batch.delete(songDoc(s));
  if (s.mine) {
    batch.update(userDoc(), {
      uploads: arrayRemove(s.id), likes: arrayRemove(s.id), recent: arrayRemove(s.id),
      ...(state.data.last?.id === s.id ? { last: null } : {}),
    });
    for (const p of state.data.playlists) if (p.songs.includes(s.id)) batch.update(under('playlists', p.id), { songs: arrayRemove(s.id) });
    if (state.data.last?.id === s.id) localStorage.removeItem(lastKey(me().uid));
  }
  batch.commit().catch(refused);
  await deleteSong(s.id).catch(() => {});
  if (s.cloud) await deleteObject(fileRef(storage, path(s))).catch(console.error);
}

/* ---------- Thông báo ---------- */

interface Feed { id: string; kind: Notice['kind']; at: number; to?: string; text: string; detail: string; song?: Song }

const NAMES = { google: 'Google', facebook: 'Facebook' };
export function feed(s: State): Feed[] {
  const own = s.notices.map((n): Feed => {
    const base = { id: n.id, kind: n.kind, at: n.at };
    switch (n.kind) {
      case 'welcome': return { ...base, to: '/tim', text: 'Tài khoản của bạn đã sẵn sàng', detail: 'Bấm trái tim để lưu bài, hoặc tạo playlist đầu tiên.' };
      case 'login': return { ...base, to: '/cai-dat', text: `Đăng nhập trên máy mới: ${n.detail}`, detail: 'Nếu không phải bạn, hãy đổi mật khẩu ngay.' };
      case 'password': return { ...base, to: '/cai-dat', text: 'Mật khẩu vừa được đổi', detail: 'Các máy khác sẽ phải đăng nhập lại.' };
      default: return { ...base, to: '/cai-dat', text: `Đã nối với ${NAMES[n.detail as Social] ?? n.detail}`, detail: 'Từ giờ bạn đăng nhập được bằng tài khoản này.' };
    }
  });
  const fresh = [
    ...albums.map((a): Feed => ({ id: a.id, kind: 'album', at: a.added, to: `/album/${a.id}`, text: `Album mới: ${a.name}`, detail: `${catalog.filter((x) => x.album === a.id).length} bài`, song: findSong(a.cover) })),
    ...s.shared.slice(0, 20).map((x): Feed => ({ id: x.id, kind: 'album', at: x.at ?? 0, to: `/the-loai/${x.genre}`, text: `Bài mới: ${x.title}`, detail: x.artist, song: x })),
  ];
  return [...own, ...fresh].sort((a, b) => b.at - a.at);
}
export const unread = (s: State) => feed(s).filter((n) => n.at > s.data.seen).length;
