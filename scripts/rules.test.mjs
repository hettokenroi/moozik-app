// Thử luật bảo mật trên Firebase giả lập: người lạ không đọc, không sửa được gì của người khác.
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayRemove, arrayUnion, deleteDoc, doc, getDoc, getDocs, collection, increment, setDoc, setLogLevel, updateDoc, writeBatch } from 'firebase/firestore';
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';

const read = (f) => readFileSync(new URL(`../firebase/${f}`, import.meta.url), 'utf8');
const user = (x = {}) => ({
  name: 'An', photo: null, likes: [], saved: [], plays: {}, recent: [], places: [], last: null, shuffle: false, repeat: 'off',
  seen: 0, devices: ['Chrome trên Windows'], uploads: [], created: 1, ...x,
});
const song = (x = {}) => ({ title: 'Bài', artist: 'Ai đó', genre: 'other', colors: ['#000000', '#ffffff', '#ff0000'], duration: 60, peaks: [0.5], size: 9, cloud: false, at: 1, ...x });
const mp3 = { contentType: 'audio/mpeg' };
const bytes = new Uint8Array(32);

// Các lần bị từ chối là đúng ý, không cần in ra.
setLogLevel('silent');

let env;
let an;
let binh;
let khach;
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
  an = as('an');
  binh = as('binh');
  khach = as();
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'users/an'), user());
    await setDoc(doc(c.firestore(), 'users/binh'), user({ name: 'Bình' }));
    await setDoc(doc(c.firestore(), 'songs/chung-1'), song({ cloud: true }));
  });
});

test('mỗi người chỉ đọc và sửa được hồ sơ của mình', async () => {
  await assertSucceeds(getDoc(doc(an.db, 'users/an')));
  await assertSucceeds(updateDoc(doc(an.db, 'users/an'), { name: 'An mới' }));
  await assertFails(getDoc(doc(binh.db, 'users/an')));
  await assertFails(updateDoc(doc(binh.db, 'users/an'), { name: 'Hack' }));
  await assertFails(deleteDoc(doc(binh.db, 'users/an')));
  await assertFails(getDoc(doc(khach.db, 'users/an')));
  await assertFails(getDocs(collection(an.db, 'users')));
});

test('hồ sơ không nhận dữ liệu lạ hoặc quá dài', async () => {
  const me = doc(an.db, 'users/an');
  await assertFails(updateDoc(me, { admin: true }));
  await assertFails(updateDoc(me, { name: '' }));
  await assertFails(updateDoc(me, { name: 'a'.repeat(61) }));
  await assertFails(updateDoc(me, { photo: 'https://xau.example/theo-doi.png' }));
  await assertFails(updateDoc(me, { photo: `data:image/jpeg;base64,${'A'.repeat(200001)}` }));
  await assertSucceeds(updateDoc(me, { photo: `data:image/jpeg;base64,${'A'.repeat(30000)}` }));
});

test('playlist và thông báo là của riêng từng người', async () => {
  const list = { name: 'Học bài', songs: ['canon'], at: 1 };
  await assertSucceeds(setDoc(doc(an.db, 'users/an/playlists/p1'), list));
  await assertSucceeds(updateDoc(doc(an.db, 'users/an/playlists/p1'), { songs: arrayUnion('hoan-ca') }));
  await assertFails(getDoc(doc(binh.db, 'users/an/playlists/p1')));
  await assertFails(setDoc(doc(binh.db, 'users/an/playlists/p2'), list));
  await assertFails(setDoc(doc(an.db, 'users/an/playlists/p3'), { ...list, name: '' }));
  await assertSucceeds(setDoc(doc(an.db, 'users/an/notices/n1'), { kind: 'login', detail: 'Chrome trên Windows', at: 1 }));
  await assertFails(setDoc(doc(binh.db, 'users/an/notices/n2'), { kind: 'login', detail: '', at: 1 }));
  await assertFails(setDoc(doc(an.db, 'users/an/notices/n3'), { kind: 'quang-cao', detail: '', at: 1 }));
});

test('không ai tự phong mình làm người quản lý được', async () => {
  await assertFails(setDoc(doc(an.db, 'admins/an'), {}));
  await assertFails(getDoc(doc(an.db, 'admins/binh')));
  await assertSucceeds(getDoc(doc(an.db, 'admins/an')));
});

test('kho chung: ai đăng nhập cũng nghe, chỉ người quản lý thêm', async () => {
  await assertSucceeds(getDoc(doc(an.db, 'songs/chung-1')));
  await assertFails(getDoc(doc(khach.db, 'songs/chung-1')));
  await assertFails(setDoc(doc(an.db, 'songs/chung-2'), song()));
  await assertFails(uploadBytes(ref(an.files, 'library/chung-2'), bytes, mp3));
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'admins/an'), {}));
  await assertSucceeds(uploadBytes(ref(an.files, 'library/chung-2'), bytes, mp3));
  await assertSucceeds(setDoc(doc(an.db, 'songs/chung-2'), song({ cloud: true })));
  await assertSucceeds(getBytes(ref(binh.files, 'library/chung-2')));
  await assertFails(getBytes(ref(khach.files, 'library/chung-2')));
  await assertFails(deleteObject(ref(binh.files, 'library/chung-2')));
  await assertFails(deleteDoc(doc(binh.db, 'songs/chung-2')));
});

const plus = (who, id, mine, stat) => {
  const b = writeBatch(who.db);
  if (mine) b.update(doc(who.db, `users/${who === an ? 'an' : 'binh'}`), mine);
  b.set(doc(who.db, `stats/${id}`), stat, { merge: true });
  return b.commit();
};
test('mỗi người chỉ thích một bài được một lần', async () => {
  await assertSucceeds(plus(an, 'canon', { likes: arrayUnion('canon') }, { likes: increment(1) }));
  await assertFails(plus(an, 'canon', { likes: arrayUnion('canon') }, { likes: increment(1) }));
  await assertFails(plus(an, 'canon', null, { likes: increment(1) }));
  await assertSucceeds(plus(binh, 'canon', { likes: arrayUnion('canon') }, { likes: increment(1) }));
  await assertSucceeds(plus(an, 'canon', { likes: arrayRemove('canon') }, { likes: increment(-1) }));
  await assertFails(plus(an, 'canon', null, { likes: increment(-1) }));
});

test('lượt nghe chỉ tăng từng lượt, không nhảy vọt được', async () => {
  await assertSucceeds(plus(an, 'canon', { 'plays.canon': increment(1) }, { plays: increment(1) }));
  await assertSucceeds(plus(an, 'canon', { 'plays.canon': increment(1) }, { plays: increment(1) }));
  await assertFails(plus(an, 'canon', { 'plays.canon': increment(1000) }, { plays: increment(1000) }));
  await assertFails(plus(an, 'canon', null, { plays: increment(1) }));
  await assertFails(setDoc(doc(an.db, 'stats/canon'), { plays: 0, likes: 0 }));
  await assertFails(deleteDoc(doc(an.db, 'stats/canon')));
});

test('nhạc riêng: phải khai báo trước, chỉ chủ nghe và xoá được', async () => {
  await assertFails(uploadBytes(ref(an.files, 'music/an/mine-1'), bytes, mp3));
  await assertFails(setDoc(doc(an.db, 'users/an/songs/mine-1'), song()));
  const b = writeBatch(an.db);
  b.update(doc(an.db, 'users/an'), { uploads: arrayUnion('mine-1') });
  b.set(doc(an.db, 'users/an/songs/mine-1'), song());
  await assertSucceeds(b.commit());
  await assertSucceeds(uploadBytes(ref(an.files, 'music/an/mine-1'), bytes, mp3));
  await assertSucceeds(getBytes(ref(an.files, 'music/an/mine-1')));
  await assertFails(getBytes(ref(binh.files, 'music/an/mine-1')));
  await assertFails(getBytes(ref(khach.files, 'music/an/mine-1')));
  await assertFails(uploadBytes(ref(binh.files, 'music/an/mine-1'), bytes, mp3));
  await assertFails(deleteObject(ref(binh.files, 'music/an/mine-1')));
  await assertSucceeds(deleteObject(ref(an.files, 'music/an/mine-1')));
});

test('chỉ nhận file nhạc, dưới 25 MB, tối đa 100 bài', async () => {
  await assertSucceeds(updateDoc(doc(an.db, 'users/an'), { uploads: ['mine-1'] }));
  await assertFails(uploadBytes(ref(an.files, 'music/an/mine-1'), bytes, { contentType: 'text/html' }));
  await assertFails(uploadBytes(ref(an.files, 'music/an/mine-1'), new Uint8Array(25 * 1024 * 1024 + 1), mp3));
  await assertFails(updateDoc(doc(an.db, 'users/an'), { uploads: Array.from({ length: 101 }, (_, i) => `mine-${i}`) }));
});
