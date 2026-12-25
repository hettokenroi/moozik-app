// Tests the security rules on the Firebase emulators: strangers cannot read or change anything that belongs to someone else.
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayRemove, arrayUnion, deleteDoc, doc, getDoc, getDocs, collection, increment, setDoc, setLogLevel, updateDoc, writeBatch } from 'firebase/firestore';
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';

const read = (f) => readFileSync(new URL(`../firebase/${f}`, import.meta.url), 'utf8');
const user = (x = {}) => ({
  name: 'Ann', photo: null, likes: [], saved: [], plays: {}, recent: [], places: [], last: null, shuffle: false, repeat: 'off',
  seen: 0, devices: ['Chrome on Windows'], uploads: [], created: 1, ...x,
});
const song = (x = {}) => ({ title: 'Song', artist: 'Someone', genre: 'other', colors: ['#000000', '#ffffff', '#ff0000'], duration: 60, peaks: [0.5], size: 9, cloud: false, at: 1, ...x });
const mp3 = { contentType: 'audio/mpeg' };
const bytes = new Uint8Array(32);

// Rejected calls are expected here, so there is no need to print them.
setLogLevel('silent');

let env;
let ann;
let ben;
let guest;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-music143',
    firestore: { rules: read('firestore.rules'), host: '127.0.0.1', port: 8180 },
    storage: { rules: read('storage.rules'), host: '127.0.0.1', port: 9199 },
  });
  const as = (id) => {
    const c = id ? env.authenticatedContext(id) : env.unauthenticatedContext();
    return { db: c.firestore(), files: c.storage() };
  };
  ann = as('ann');
  ben = as('ben');
  guest = as();
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'users/ann'), user());
    await setDoc(doc(c.firestore(), 'users/ben'), user({ name: 'Ben' }));
    await setDoc(doc(c.firestore(), 'songs/shared-1'), song({ cloud: true }));
  });
});

test('people can only read and edit their own profile', async () => {
  await assertSucceeds(getDoc(doc(ann.db, 'users/ann')));
  await assertSucceeds(updateDoc(doc(ann.db, 'users/ann'), { name: 'New Ann' }));
  await assertFails(getDoc(doc(ben.db, 'users/ann')));
  await assertFails(updateDoc(doc(ben.db, 'users/ann'), { name: 'Hack' }));
  await assertFails(deleteDoc(doc(ben.db, 'users/ann')));
  await assertFails(getDoc(doc(guest.db, 'users/ann')));
  await assertFails(getDocs(collection(ann.db, 'users')));
});

test('a profile rejects unknown fields and values that are too long', async () => {
  const me = doc(ann.db, 'users/ann');
  await assertFails(updateDoc(me, { admin: true }));
  await assertFails(updateDoc(me, { name: '' }));
  await assertFails(updateDoc(me, { name: 'a'.repeat(61) }));
  await assertFails(updateDoc(me, { photo: 'https://bad.example/track.png' }));
  await assertFails(updateDoc(me, { photo: `data:image/jpeg;base64,${'A'.repeat(200001)}` }));
  await assertSucceeds(updateDoc(me, { photo: `data:image/jpeg;base64,${'A'.repeat(30000)}` }));
});

test('playlists and notifications belong to one person', async () => {
  const list = { name: 'Study', songs: ['canon'], at: 1 };
  await assertSucceeds(setDoc(doc(ann.db, 'users/ann/playlists/p1'), list));
  await assertSucceeds(updateDoc(doc(ann.db, 'users/ann/playlists/p1'), { songs: arrayUnion('ode-to-joy') }));
  await assertFails(getDoc(doc(ben.db, 'users/ann/playlists/p1')));
  await assertFails(setDoc(doc(ben.db, 'users/ann/playlists/p2'), list));
  await assertFails(setDoc(doc(ann.db, 'users/ann/playlists/p3'), { ...list, name: '' }));
  await assertSucceeds(setDoc(doc(ann.db, 'users/ann/notices/n1'), { kind: 'login', detail: 'Chrome on Windows', at: 1 }));
  await assertFails(setDoc(doc(ben.db, 'users/ann/notices/n2'), { kind: 'login', detail: '', at: 1 }));
  await assertFails(setDoc(doc(ann.db, 'users/ann/notices/n3'), { kind: 'ads', detail: '', at: 1 }));
});

test('nobody can make themselves a manager', async () => {
  await assertFails(setDoc(doc(ann.db, 'admins/ann'), {}));
  await assertFails(getDoc(doc(ann.db, 'admins/ben')));
  await assertSucceeds(getDoc(doc(ann.db, 'admins/ann')));
});

test('shared library: anyone signed in can listen, only managers can add', async () => {
  await assertSucceeds(getDoc(doc(ann.db, 'songs/shared-1')));
  await assertFails(getDoc(doc(guest.db, 'songs/shared-1')));
  await assertFails(setDoc(doc(ann.db, 'songs/shared-2'), song()));
  await assertFails(uploadBytes(ref(ann.files, 'library/shared-2'), bytes, mp3));
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'admins/ann'), {}));
  await assertSucceeds(uploadBytes(ref(ann.files, 'library/shared-2'), bytes, mp3));
  await assertSucceeds(setDoc(doc(ann.db, 'songs/shared-2'), song({ cloud: true })));
  await assertSucceeds(getBytes(ref(ben.files, 'library/shared-2')));
  await assertFails(getBytes(ref(guest.files, 'library/shared-2')));
  await assertFails(deleteObject(ref(ben.files, 'library/shared-2')));
  await assertFails(deleteDoc(doc(ben.db, 'songs/shared-2')));
});

const plus = (who, id, mine, stat) => {
  const b = writeBatch(who.db);
  if (mine) b.update(doc(who.db, `users/${who === ann ? 'ann' : 'ben'}`), mine);
  b.set(doc(who.db, `stats/${id}`), stat, { merge: true });
  return b.commit();
};
test('each person can like a song only once', async () => {
  await assertSucceeds(plus(ann, 'canon', { likes: arrayUnion('canon') }, { likes: increment(1) }));
  await assertFails(plus(ann, 'canon', { likes: arrayUnion('canon') }, { likes: increment(1) }));
  await assertFails(plus(ann, 'canon', null, { likes: increment(1) }));
  await assertSucceeds(plus(ben, 'canon', { likes: arrayUnion('canon') }, { likes: increment(1) }));
  await assertSucceeds(plus(ann, 'canon', { likes: arrayRemove('canon') }, { likes: increment(-1) }));
  await assertFails(plus(ann, 'canon', null, { likes: increment(-1) }));
});

test('plays go up one at a time and cannot jump', async () => {
  await assertSucceeds(plus(ann, 'canon', { 'plays.canon': increment(1) }, { plays: increment(1) }));
  await assertSucceeds(plus(ann, 'canon', { 'plays.canon': increment(1) }, { plays: increment(1) }));
  await assertFails(plus(ann, 'canon', { 'plays.canon': increment(1000) }, { plays: increment(1000) }));
  await assertFails(plus(ann, 'canon', null, { plays: increment(1) }));
  await assertFails(setDoc(doc(ann.db, 'stats/canon'), { plays: 0, likes: 0 }));
  await assertFails(deleteDoc(doc(ann.db, 'stats/canon')));
});

test('private music: must be listed first, only the owner can play and delete it', async () => {
  await assertFails(uploadBytes(ref(ann.files, 'music/ann/mine-1'), bytes, mp3));
  await assertFails(setDoc(doc(ann.db, 'users/ann/songs/mine-1'), song()));
  const b = writeBatch(ann.db);
  b.update(doc(ann.db, 'users/ann'), { uploads: arrayUnion('mine-1') });
  b.set(doc(ann.db, 'users/ann/songs/mine-1'), song());
  await assertSucceeds(b.commit());
  await assertSucceeds(uploadBytes(ref(ann.files, 'music/ann/mine-1'), bytes, mp3));
  await assertSucceeds(getBytes(ref(ann.files, 'music/ann/mine-1')));
  await assertFails(getBytes(ref(ben.files, 'music/ann/mine-1')));
  await assertFails(getBytes(ref(guest.files, 'music/ann/mine-1')));
  await assertFails(uploadBytes(ref(ben.files, 'music/ann/mine-1'), bytes, mp3));
  await assertFails(deleteObject(ref(ben.files, 'music/ann/mine-1')));
  await assertSucceeds(deleteObject(ref(ann.files, 'music/ann/mine-1')));
});

test('only audio files under 25 MB, 100 songs at most', async () => {
  await assertSucceeds(updateDoc(doc(ann.db, 'users/ann'), { uploads: ['mine-1'] }));
  await assertFails(uploadBytes(ref(ann.files, 'music/ann/mine-1'), bytes, { contentType: 'text/html' }));
  await assertFails(uploadBytes(ref(ann.files, 'music/ann/mine-1'), new Uint8Array(25 * 1024 * 1024 + 1), mp3));
  await assertFails(updateDoc(doc(ann.db, 'users/ann'), { uploads: Array.from({ length: 101 }, (_, i) => `mine-${i}`) }));
});
