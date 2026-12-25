import { useEffect, useState, useSyncExternalStore } from 'react';
import { artwork } from './cover';
import { readSong } from './db';
import { allSongs, canPlay, countPlay, findSong, getState, logout, saveLast, savePrefs, songUrl, toast } from './store';
import type { Last, Place, Repeat, Song } from './types';

interface PlayerState {
  /** The order being played. */
  queue: string[];
  /** The original order, to go back to when shuffle is turned off. */
  base: string[];
  pos: number;
  /** The album, playlist... this list is being played from. */
  from: Place | null;
  playing: boolean;
  shuffle: boolean;
  repeat: Repeat;
  volume: number;
}

const audio = new Audio();
audio.preload = 'auto';
audio.volume = Math.min(1, Math.max(0, Number(localStorage.getItem('m143.volume') ?? 1) || 0));

const empty = (): PlayerState => ({ queue: [], base: [], pos: 0, from: null, playing: false, shuffle: false, repeat: 'off', volume: audio.volume });
let st = empty();

const subs = new Set<() => void>();
const set = (patch: Partial<PlayerState>) => {
  st = { ...st, ...patch };
  subs.forEach((f) => f());
};

const getPlayer = () => st;
export const usePlayer = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), getPlayer);
export const currentId = (): string | undefined => st.queue[st.pos];
export const useCurrentSong = () => {
  const p = usePlayer();
  const id = p.queue[p.pos];
  return id ? findSong(id) : undefined;
};
export const now = () => audio.currentTime || 0;
/** Where playback is, even while the file has not loaded far enough to seek there. */
const spot = () => (audio.readyState ? audio.currentTime : startAt);

/** The current time, updated a few times a second. */
export function useNow() {
  const [t, setT] = useState(now);
  useEffect(() => {
    const f = () => setT(now());
    const events = ['timeupdate', 'seeked', 'emptied', 'loadedmetadata'];
    f();
    events.forEach((e) => audio.addEventListener(e, f));
    return () => events.forEach((e) => audio.removeEventListener(e, f));
  }, []);
  return t;
}

let ticket = 0;
let blobUrl = '';
let heard = 0;
let counted = false;
let lastTick = 0;
/** Fetching the file. Pressing play or pause now is remembered and applied when the file arrives. */
let fetching = false;
let want = false;
/** The file failed, for example because the connection dropped. The next play has to reload it, as the audio element won't do that itself. */
let broken = false;
let startAt = 0;
/** Something changed and is not saved yet, for example after seeking while paused. */
let dirty = false;

async function load(autoplay: boolean, at = 0) {
  const mine = ++ticket;
  const id = currentId();
  const song = id ? findSong(id) : undefined;
  if (!song) return;
  heard = 0;
  counted = false;
  lastTick = at;
  startAt = at;
  fetching = false;
  let src = song.src ? new URL(song.src, document.baseURI).href : '';
  if (!src) {
    fetching = true;
    want = autoplay;
    audio.pause();
    set({ playing: want });
    const failed = (text: string) => {
      fetching = false;
      set({ playing: false });
      toast(text);
    };
    const row = await readSong(song.id).catch(() => undefined);
    if (mine !== ticket) return;
    if (row) src = URL.createObjectURL(row.file);
    else if (song.cloud) {
      src = await songUrl(song).catch(() => '');
      if (mine !== ticket) return;
      if (!src) return failed(`Couldn't load "${song.title}" from Firebase. Check your connection and try again.`);
    } else return failed(`"${song.title}" is only on the device that added it.`);
    autoplay = want;
  }
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = src.startsWith('blob:') ? src : '';
  audio.src = src;
  fetching = false;
  broken = false;
  if (at > 0) audio.addEventListener('loadedmetadata', () => mine === ticket && (audio.currentTime = at), { once: true });
  describe(song.id);
  if (!autoplay) return;
  // Save as soon as the song changes: if the phone locks and then kills the app, the browser gives no warning.
  remember(at);
  await start();
}

async function start() {
  if (broken) return load(true, spot());
  try {
    await audio.play();
  } catch (e) {
    // AbortError happens when songs are changed too quickly. It isn't a real error.
    if ((e as DOMException).name === 'NotAllowedError') toast('Your browser blocked autoplay. Press play to listen.');
  }
}

function describe(id: string) {
  if (!('mediaSession' in navigator)) return;
  const song = findSong(id)!;
  const meta = { title: song.title, artist: song.artist, album: 'Moozik App' };
  navigator.mediaSession.metadata = new MediaMetadata(meta);
  artwork(song)
    .then((src) => {
      if (currentId() === id) navigator.mediaSession.metadata = new MediaMetadata({ ...meta, artwork: [{ src, sizes: '512x512', type: 'image/png' }] });
    })
    .catch(() => {});
}

const mix = (ids: string[]) => {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const startWith = (id: string, ids: string[]) => [id, ...mix(ids.filter((x) => x !== id))];

/** Plays a list, starting from the song `id`. */
export function playList(ids: string[], id?: string, from: Place | null = null) {
  if (!ids.length) return;
  if (id && id === currentId() && from?.to === st.from?.to) return resume(ids);
  const able = ids.filter(canPlay);
  const pool = able.length ? able : ids;
  const first = id ?? (st.shuffle ? pool[Math.floor(Math.random() * pool.length)] : pool[0]);
  const queue = st.shuffle ? startWith(first, ids) : [...ids];
  set({ base: [...ids], queue, pos: queue.indexOf(first), from });
  if (from && !/^\/(#|search)/.test(from.to)) savePrefs({ places: [from.to, ...getState().data.places.filter((x) => x !== from.to)].slice(0, 12) });
  void load(true);
}

/** Playing the list that is already on: carry on from the same spot, and bring back songs missing from the queue. */
export function resume(ids: string[]) {
  const id = currentId();
  if (id && audio.paused && !fetching && ids.includes(id) && ids.some((x) => !st.queue.includes(x))) {
    const queue = st.shuffle ? startWith(id, ids) : [...ids];
    set({ base: [...ids], queue, pos: queue.indexOf(id) });
  }
  toggle();
}

export function toggle() {
  if (!currentId()) return;
  if (fetching) return set({ playing: (want = !want) });
  if (audio.paused) void start();
  else audio.pause();
}

export function jump(pos: number) {
  if (pos === st.pos) return toggle();
  set({ pos });
  void load(true);
}

/** From position `i`, moving by `step`, finds the first song this device can play. Returns -1 if there is none. */
function ready(i: number, step: 1 | -1) {
  while (i >= 0 && i < st.queue.length && !canPlay(st.queue[i])) i += step;
  return i < st.queue.length ? Math.max(-1, i) : -1;
}

export function next(auto = false) {
  const after = ready(st.pos + 1, 1);
  const pos = after < 0 ? ready(0, 1) : after;
  if (pos < 0) return;
  set({ pos });
  if (after >= 0 || !auto || st.repeat === 'all') return void load(true);
  // End of the list: go back to the first song and stop, so the next press plays the whole list again.
  remember(0);
  void load(false);
}

export function prev() {
  if (!st.queue.length) return;
  const before = ready(st.pos - 1, -1);
  const pos = before < 0 && st.repeat !== 'off' ? ready(st.queue.length - 1, -1) : before;
  if (audio.currentTime > 3 || pos < 0) {
    audio.currentTime = 0;
    return;
  }
  set({ pos });
  void load(true);
}

export function seek(t: number) {
  if (!currentId()) return;
  audio.currentTime = Math.max(0, Math.min(t, (audio.duration || findSong(currentId()!)?.duration || 0) - 0.05));
  lastTick = audio.currentTime;
  dirty = true;
}

export function toggleShuffle() {
  const id = currentId();
  const shuffle = !st.shuffle;
  if (id) {
    const queue = shuffle ? startWith(id, st.base) : [...st.base];
    set({ shuffle, queue, pos: queue.indexOf(id) });
  } else set({ shuffle });
  savePrefs({ shuffle });
}

export function cycleRepeat() {
  const repeat: Repeat = st.repeat === 'off' ? 'all' : st.repeat === 'all' ? 'one' : 'off';
  set({ repeat });
  savePrefs({ repeat });
}

export function setVolume(v: number) {
  audio.volume = v;
  localStorage.setItem('m143.volume', String(v));
  set({ volume: v });
}

export function playNext(id: string) {
  const cur = currentId();
  if (!cur) return playList([id]);
  if (id === cur) return;
  if (!canPlay(id)) return toast(`"${findSong(id)?.title}" is only on the device that added it.`);
  const insert = (list: string[]) => {
    const rest = list.filter((x) => x !== id);
    rest.splice(rest.indexOf(cur) + 1, 0, id);
    return rest;
  };
  const queue = insert(st.queue);
  set({ queue, base: insert(st.base), pos: queue.indexOf(cur) });
  remember();
  toast('This song will play next.');
}

/** Takes a song out of the queue, for example when its file has just been deleted. */
export function dropFromQueue(id: string) {
  const cur = currentId();
  const queue = st.queue.filter((x) => x !== id);
  const base = st.base.filter((x) => x !== id);
  if (cur !== id) {
    set({ queue, base, pos: Math.max(0, queue.indexOf(cur ?? '')) });
    return remember();
  }
  const wasPlaying = !audio.paused;
  if (!queue.length) {
    const { shuffle, repeat } = st;
    stop();
    return set({ shuffle, repeat });
  }
  set({ queue, base, pos: Math.min(st.pos, queue.length - 1) });
  void load(wasPlaying);
}

export function stop() {
  ticket++;
  fetching = false;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  set({ ...empty() });
}

/** Where to resume a song. If it was played to the end, start over, or pressing play would finish it at once. */
export const resumeAt = (last: Last | null, song: Song) => (last?.id === song.id && last.at < song.duration - 3 ? last.at : 0);

/** Reopens the last song at the spot where it stopped. */
export function restore() {
  const { last, shuffle, repeat } = getState().data;
  set({ shuffle, repeat });
  const song = last && findSong(last.id);
  if (!last || !song || currentId()) return;
  const saved = (last.list ?? []).filter((id) => findSong(id));
  const base = saved.includes(last.id) ? saved : allSongs().map((s) => s.id);
  const queue = shuffle ? startWith(last.id, base) : [...base];
  set({ queue, base, pos: queue.indexOf(last.id), from: last.from });
  void load(false, resumeAt(last, song));
}

function remember(at = Math.floor(spot())) {
  const id = currentId();
  dirty = false;
  if (id) saveLast({ id, at, list: st.base, from: st.from });
}
/** About to leave the app. If this device played nothing new, do nothing, so another device's spot isn't overwritten. */
const park = () => {
  if (!audio.paused || dirty) remember();
};

/** Logging out: remember the spot, then stop the music. */
export function leave() {
  park();
  stop();
  return logout();
}

audio.addEventListener('play', () => {
  set({ playing: true });
  const id = currentId();
  const { recent } = getState().data;
  if (id && recent[0] !== id) savePrefs({ recent: [id, ...recent.filter((x) => x !== id)].slice(0, 20) });
});
audio.addEventListener('pause', () => {
  if (fetching) return;
  set({ playing: false });
  // When a song ends, next() takes care of saving.
  if (audio.src && !audio.ended && !broken) remember();
});
audio.addEventListener('ended', () => {
  if (st.repeat === 'one') {
    audio.currentTime = 0;
    heard = 0;
    counted = false;
    void start();
  } else next(true);
});
audio.addEventListener('error', () => {
  const id = currentId();
  if (!id || !audio.getAttribute('src')) return;
  broken = true;
  audio.pause();
  set({ playing: false });
  toast(`Couldn't play "${findSong(id)?.title}". Try again or pick another song.`);
});
audio.addEventListener('timeupdate', () => {
  const step = audio.currentTime - lastTick;
  lastTick = audio.currentTime;
  if (step > 0 && step < 1.5) heard += step;
  const id = currentId();
  // A play only counts after 10 seconds of listening.
  if (!counted && heard >= 10 && id) {
    counted = true;
    countPlay(id);
  }
  if ('mediaSession' in navigator && Number.isFinite(audio.duration)) {
    navigator.mediaSession.setPositionState?.({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration) });
  }
});
window.addEventListener('pagehide', park);
document.addEventListener('visibilitychange', () => document.hidden && park());

if ('mediaSession' in navigator) {
  const on = (name: MediaSessionAction, fn: MediaSessionActionHandler) => {
    try {
      navigator.mediaSession.setActionHandler(name, fn);
    } catch {
      /* older browsers don't have this button */
    }
  };
  on('play', () => void start());
  on('pause', () => audio.pause());
  on('nexttrack', () => next());
  on('previoustrack', prev);
  on('seekto', (d) => d.seekTime != null && seek(d.seekTime));
}
