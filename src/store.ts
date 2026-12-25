// All of the app's data. It is read from Firestore in real time, so a change on one device shows up on the others at once.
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
import { albums, catalog, many, paletteFor } from './catalog';
import { deleteSong, putSong, readSong, songIds } from './db';
import { analyse, deviceName, randomId, squarePhoto } from './device';
import { auth, db, storage } from './firebase';
import type { Last, Notice, Playlist, Song, Social, User, UserData } from './types';

type Theme = 'dark' | 'light';

export interface State {
  phase: 'loading' | 'out' | 'in';
  user: User | null;
  /** Allowed to add music to the shared library. */
  admin: boolean;
  data: UserData;
  mine: Song[];
  /** The person's own songs whose files are on this device. */
  here: Set<string>;
  shared: Song[];
  notices: Notice[];
  stats: { plays: Record<string, number>; likes: Record<string, number> };
  /** How much of each song has been uploaded, in percent. */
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
  } catch { /* private browsing doesn't allow saving */ }
  set({ theme });
}

window.addEventListener('offline', () => state.user && toast('You\'re offline. Your changes will be saved when the connection is back.'));

/* ---------- Reading data ---------- */

let stop: (() => void)[] = [];
let newName = '';

const me = () => auth.currentUser!;
const userDoc = (uid = me().uid) => doc(db, 'users', uid);
const under = (name: 'playlists' | 'songs' | 'notices', id: string) => doc(db, 'users', me().uid, name, id);

const profile = (u: FireUser, d?: DocumentData): User => {
  const ids = u.providerData.map((p) => p.providerId);
  return {
    id: u.uid, name: d?.name ?? u.displayName ?? 'You', email: u.email, verified: u.emailVerified, photo: d?.photo ?? null,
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
  const name = (newName || u.displayName || u.email?.split('@')[0] || 'New listener').trim().slice(0, 60);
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
    if (live()) toast("Couldn't read your data from Firebase. Check your connection and reload the page.");
  };
  // Offline on the very first visit on this device: still open the app, so the built-in songs can be played.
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
      // Storage only accepts a file once Firestore knows about the song, so wait for the server before uploading.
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

/* ---------- Account ---------- */

export type Fail = { field: 'name' | 'email' | 'password' | 'old' | 'form'; text: string };

const checkName = (name: string): Fail | null =>
  name.trim().length < 2 ? { field: 'name', text: 'Your name needs at least 2 characters.' } : null;
const checkEmail = (email: string): Fail | null =>
  /^\S+@\S+\.\S+$/.test(email.trim()) ? null : { field: 'email', text: 'That email doesn\'t look right. Example: name@gmail.com.' };
const checkPassword = (p: string): Fail | null =>
  p.length >= 6 ? null : { field: 'password', text: 'Your password needs at least 6 characters.' };

/** Turns a Firebase error code into something people can understand. */
function explain(e: unknown, passwordField: Fail['field'] = 'password'): Fail {
  const code = (e as { code?: string }).code ?? '';
  const say = (field: Fail['field'], text: string): Fail => ({ field, text });
  switch (code) {
    case 'auth/email-already-in-use': return say('email', 'This email already has an account. Log in instead.');
    case 'auth/invalid-email': return say('email', 'That email doesn\'t look right. Example: name@gmail.com.');
    case 'auth/missing-password': return say(passwordField, 'Enter your password.');
    case 'auth/weak-password': return say('password', 'That password is too easy to guess. Try a longer one.');
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return say(passwordField, passwordField === 'old' ? 'That is not your current password.' : 'Wrong email or password. If you signed up with Google, press "Continue with Google".');
    case 'auth/too-many-requests': return say('form', 'Too many failed attempts. Wait a few minutes and try again.');
    case 'auth/network-request-failed': return say('form', 'You\'re offline. Check your connection and try again.');
    case 'auth/popup-blocked': return say('form', 'Your browser blocked the sign-in window. Allow pop-ups and try again.');
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled': return say('form', '');
    case 'auth/account-exists-with-different-credential': return say('form', 'This email already has an account. Sign in the way you did before, then connect this one in Settings.');
    case 'auth/credential-already-in-use': return say('form', 'That account is already connected to someone else.');
    case 'auth/operation-not-allowed': return say('form', 'This way of signing in is not turned on yet.');
    case 'auth/requires-recent-login': return say('form', 'To keep your account safe, log out, log back in and try again.');
    default:
      console.error(e);
      return say('form', 'Firebase is having a problem. Try again in a few minutes.');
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
  const bad = checkEmail(email) ?? (password ? null : { field: 'password' as const, text: 'Enter your password.' });
  return bad ?? attempt(() => signInWithEmailAndPassword(auth, email.trim(), password));
}

export const loginWith = (p: Social) => attempt(() => signInWithPopup(auth, provider(p)));

export async function sendReset(email: string) {
  const bad = checkEmail(email);
  if (bad) return bad;
  const fail = await attempt(() => sendPasswordResetEmail(auth, email.trim()));
  // Never reveal which emails have accounts, so strangers can't probe for them.
  return fail?.text.startsWith('Wrong email') ? null : fail;
}

export const resendVerification = () => attempt(() => sendEmailVerification(me()));

/** People open the link in another tab, so check again when they come back. */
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
      // After a while, a Google account has to be confirmed again in a Google window.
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
    toast('Couldn\'t open that picture. Choose another JPG, PNG or WebP file.');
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

/* ---------- Writing data ---------- */

const refused = (e: unknown) => {
  console.error(e);
  toast("Firebase didn't accept that change. Reload the page and try again.");
};
const save = (fields: DocumentData) => {
  if (auth.currentUser) updateDoc(userDoc(), fields).catch(refused);
};

export const savePrefs = (v: Partial<Pick<UserData, 'shuffle' | 'repeat' | 'seen' | 'places' | 'recent'>>) => save(v);

export function saveLast(last: Omit<Last, 'when'>) {
  if (!auth.currentUser || state.phase !== 'in') return;
  const full = { ...last, list: last.list.slice(0, 500), when: Date.now() };
  // If the tab closes suddenly, Firestore may not have saved yet, so keep a copy on this device too.
  try {
    localStorage.setItem(lastKey(auth.currentUser.uid), JSON.stringify(full));
  } catch { /* private browsing doesn't allow saving */ }
  save({ last: full });
}

export function toggleLike(id: string) {
  const on = !state.data.likes.includes(id);
  const batch = writeBatch(db);
  batch.update(userDoc(), { likes: on ? arrayUnion(id) : arrayRemove(id) });
  if (!id.startsWith('mine-')) batch.set(doc(db, 'stats', id), { likes: increment(on ? 1 : -1) }, { merge: true });
  batch.commit().catch(refused);
  // Change the screen right away, so two quick taps still count correctly.
  set({ data: { ...state.data, likes: on ? [id, ...state.data.likes] : state.data.likes.filter((x) => x !== id) } });
  bump('likes', id, on ? 1 : -1);
}
/** Adds to the number on screen right away, without reading Firestore again. */
const bump = (key: 'plays' | 'likes', id: string, by: number) =>
  set({ stats: { ...state.stats, [key]: { ...state.stats[key], [id]: Math.max(0, (state.stats[key][id] ?? 0) + by) } } });

/** Saves an album ("album:pocket-classics") or follows an artist ("artist:erik-satie"). */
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
  // Show it right away so the playlist page can open without waiting for Firestore.
  set({ data: { ...state.data, playlists: [list, ...state.data.playlists.filter((p) => p.id !== id)] } });
  return list;
}
const patchList = (id: string, v: DocumentData) => updateDoc(under('playlists', id), v).catch(refused);
export const renamePlaylist = (id: string, name: string) => patchList(id, { name: name.trim() });
export const addToPlaylist = (id: string, song: string) => patchList(id, { songs: arrayUnion(song) });
export const removeFromPlaylist = (id: string, song: string) => patchList(id, { songs: arrayRemove(song) });
export const deletePlaylist = (id: string) => deleteDoc(under('playlists', id)).catch(refused);

/* ---------- Songs ---------- */

export const allSongs = (s: State = state) => [...catalog, ...s.shared, ...s.mine];
export const findSong = (id: string) => catalog.find((x) => x.id === id) ?? state.shared.find((x) => x.id === id) ?? state.mine.find((x) => x.id === id);
/** Until a person's own song is uploaded to Firebase, only the device with the file can play it. */
export const canPlay = (id: string) => {
  const s = findSong(id);
  return !!s && (!!s.src || !!s.cloud || state.here.has(id));
};
export const pickSongs = (ids: string[]) => ids.map(findSong).filter((x): x is Song => !!x);

const path = (s: Song) => (s.shared ? `library/${s.id}` : `music/${me().uid}/${s.id}`);
const urls = new Map<string, string>();

/** The address for streaming straight from Firebase Storage. */
export async function songUrl(s: Song) {
  const known = urls.get(s.id);
  if (known) return known;
  const url = await getDownloadURL(fileRef(storage, path(s)));
  urls.set(s.id, url);
  return url;
}

/** Until Storage is turned on in Firebase, people's own music stays on their device. */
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
/** Uploads songs still waiting on this device, for example because the connection dropped while adding them. */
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
      if (!warned) toast("Couldn't upload your music to Firebase yet. You can still play it on this device.");
      warned = true;
      return;
    }
  }
}
window.addEventListener('online', () => void resumeUploads());

const MAX_MB = 25;
export const MAX_SONGS = 100;

/** Adds music files to the person's own library, or to the shared one for managers. */
export async function importFiles(files: File[], shared = false) {
  const failed: string[] = [];
  let added = 0;
  for (const file of files) {
    try {
      if (file.size > MAX_MB * 1024 * 1024) throw new Error('too big');
      if (!shared && state.mine.length >= MAX_SONGS) throw new Error('full');
      const { duration, peaks } = await analyse(file);
      const base = file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim() || file.name;
      const cut = base.indexOf(' - ');
      const fields = {
        title: (cut > 0 ? base.slice(cut + 3).trim() : base).slice(0, 200) || base,
        artist: (cut > 0 ? base.slice(0, cut).trim() : 'Unknown artist').slice(0, 200),
        genre: 'other', colors: paletteFor(base), duration, peaks, size: file.size, at: Date.now(), cloud: shared,
      };
      if (shared) {
        const id = `shared-${randomId(6)}`;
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

/* ---------- Notifications ---------- */

interface Feed { id: string; kind: Notice['kind']; at: number; to?: string; text: string; detail: string; song?: Song }

const NAMES = { google: 'Google', facebook: 'Facebook' };
export function feed(s: State): Feed[] {
  const own = s.notices.map((n): Feed => {
    const base = { id: n.id, kind: n.kind, at: n.at };
    switch (n.kind) {
      case 'welcome': return { ...base, to: '/search', text: 'Your account is ready', detail: 'Tap the heart to save a song, or create your first playlist.' };
      case 'login': return { ...base, to: '/settings', text: `New sign-in: ${n.detail}`, detail: 'If this wasn\'t you, change your password now.' };
      case 'password': return { ...base, to: '/settings', text: 'Your password was changed', detail: 'Other devices will have to log in again.' };
      default: return { ...base, to: '/settings', text: `${NAMES[n.detail as Social] ?? n.detail} connected`, detail: 'You can now sign in with this account.' };
    }
  });
  const fresh = [
    ...albums.map((a): Feed => ({ id: a.id, kind: 'album', at: a.added, to: `/album/${a.id}`, text: `New album: ${a.name}`, detail: many(catalog.filter((x) => x.album === a.id).length, 'song'), song: findSong(a.cover) })),
    ...s.shared.slice(0, 20).map((x): Feed => ({ id: x.id, kind: 'album', at: x.at ?? 0, to: `/genre/${x.genre}`, text: `New song: ${x.title}`, detail: x.artist, song: x })),
  ];
  return [...own, ...fresh].sort((a, b) => b.at - a.at);
}
export const unread = (s: State) => feed(s).filter((n) => n.at > s.data.seen).length;
