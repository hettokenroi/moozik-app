// Music added by the person lives in IndexedDB, because localStorage is far too small.
import type { Song } from './types';

interface StoredSong extends Song {
  owner: string;
  file: Blob;
}

let opening: Promise<IDBDatabase> | undefined;

function open() {
  opening ??= new Promise<IDBDatabase>((ok, fail) => {
    const req = indexedDB.open('music143', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('songs', { keyPath: 'id' }).createIndex('owner', 'owner');
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  }).catch((e) => {
    opening = undefined;
    throw e;
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((ok, fail) => {
    const tx = db.transaction('songs', mode);
    const req = fn(tx.objectStore('songs'));
    tx.oncomplete = () => ok(req.result);
    tx.onerror = tx.onabort = () => fail(tx.error ?? req.error);
  });
}

export const putSong = (s: StoredSong) => run('readwrite', (st) => st.put(s));
export const readSong = (id: string) => run<StoredSong | undefined>('readonly', (st) => st.get(id));
/** The songs whose files are on this device. */
export const songIds = (owner: string) => run('readonly', (st) => st.index('owner').getAllKeys(owner)) as Promise<string[]>;
export const deleteSong = (id: string) => run('readwrite', (st) => st.delete(id));
