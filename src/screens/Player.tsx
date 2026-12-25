import {
  ChevronDown, ListMusic, Maximize2, MoreHorizontal, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2, VolumeX, X,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { aboutArtist, clock, slug } from '../catalog';
import { Cover, Disc } from '../components/Cover';
import { anchorOf, openDialog } from '../components/dialog';
import { LikeButton, SongMenu } from '../components/songs';
import { textOn } from '../cover';
import {
  cycleRepeat, dropFromQueue, jump, next, prev, seek, setVolume, toggle, toggleShuffle, useCurrentSong, useNow, usePlayer,
} from '../player';
import { back, useTitle } from '../router';
import { findSong } from '../store';
import type { Song } from '../types';

function Seek({ song }: { song: Song }) {
  const t = Math.min(useNow(), song.duration);
  return (
    <div className="seek">
      <span>{clock(t)}</span>
      <input
        type="range" min={0} max={Math.floor(song.duration)} step={1} value={Math.floor(t)}
        style={{ '--p': `${(t / song.duration) * 100}%` } as CSSProperties}
        onChange={(e) => seek(Number(e.target.value))}
        aria-label="Seek" aria-valuetext={`${clock(t)} of ${clock(song.duration)}`}
      />
      <span>{clock(song.duration)}</span>
    </div>
  );
}

function PlayButton({ className = 'icon play' }: { className?: string }) {
  const { playing } = usePlayer();
  return <button className={className} onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button>;
}

function Controls() {
  const { shuffle, repeat } = usePlayer();
  const mode = { off: 'Repeat: off', all: 'Repeat: whole list', one: 'Repeat: one song' }[repeat];
  return (
    <div className="controls">
      <button className="icon mode" aria-pressed={shuffle} onClick={toggleShuffle} aria-label="Shuffle" title="Shuffle"><Shuffle /></button>
      <button className="icon" onClick={prev} aria-label="Previous song"><SkipBack fill="currentColor" /></button>
      <PlayButton />
      <button className="icon" onClick={() => next()} aria-label="Next song"><SkipForward fill="currentColor" /></button>
      <button className="icon mode" aria-pressed={repeat !== 'off'} onClick={cycleRepeat} aria-label={mode} title={mode}>{repeat === 'one' ? <Repeat1 /> : <Repeat />}</button>
    </div>
  );
}

let before = 1;
function Volume() {
  const { volume } = usePlayer();
  return (
    <div className="volume">
      <button
        className="icon" aria-label={volume ? 'Mute' : 'Unmute'}
        onClick={() => {
          if (volume) before = volume;
          setVolume(volume ? 0 : before);
        }}
      >
        {volume ? <Volume2 /> : <VolumeX />}
      </button>
      <input type="range" min={0} max={1} step={0.05} value={volume} style={{ '--p': `${volume * 100}%` } as CSSProperties} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume" />
    </div>
  );
}

/** The player bar at the bottom of a wide screen. */
export function PlayerBar({ panel, onPanel }: { panel: boolean | null; onPanel: () => void }) {
  const song = useCurrentSong();
  if (!song) return <section className="bar empty-bar" aria-label="Player"><p className="muted">Pick a song to start listening.</p></section>;
  return (
    <section className="bar" aria-label="Player">
      <div className="bar-song">
        <a href="#/playing" className="thumb" aria-label="Open the full player"><Cover song={song} /></a>
        <div className="grow">
          <a className="track-title" href="#/playing">{song.title}</a>
          <a className="track-sub" href={`#/artist/${slug(song.artist)}`}>{song.artist}</a>
        </div>
        <LikeButton song={song} />
      </div>
      <div className="bar-main"><Controls /><Seek song={song} /></div>
      <div className="bar-side">
        {panel !== null && <button className="icon mode" aria-pressed={panel} onClick={onPanel} aria-label="Show the current song and the queue" title="Now playing"><ListMusic /></button>}
        <Volume />
        <a className="icon" href="#/playing" aria-label="Full screen" title="Full screen"><Maximize2 /></a>
      </div>
    </section>
  );
}

/** The floating player bar on a phone. */
export function MiniPlayer() {
  const song = useCurrentSong();
  const t = useNow();
  if (!song) return null;
  return (
    <section className="mini" aria-label="Player" style={{ background: song.colors[0], color: textOn(song.colors[0]), '--like': 'currentColor' } as CSSProperties}>
      <a className="mini-song" href="#/playing" aria-label={`Open the player: ${song.title}, ${song.artist}`}>
        <span className="thumb"><Cover song={song} /></span>
        <span className="grow"><span className="track-title">{song.title}</span><span className="track-sub">{song.artist}</span></span>
      </a>
      <LikeButton song={song} />
      <PlayButton className="icon" />
      <div className="mini-line"><i style={{ width: `${Math.min(100, (t / song.duration) * 100)}%` }} /></div>
    </section>
  );
}

function Queue() {
  const { queue, pos } = usePlayer();
  const rest = queue.map((id, i) => ({ id, i, song: findSong(id) })).filter((x) => x.i > pos && x.song);
  if (!rest.length) return <p className="muted">The list ends after this song.</p>;
  return (
    <ol className="queue">
      {rest.map(({ id, i, song }) => (
        <li key={id}>
          <button className="queue-play" onClick={() => jump(i)}>
            <span className="thumb"><Cover song={song!} /></span>
            <span className="grow"><span className="track-title">{song!.title}</span><span className="track-sub">{song!.artist}</span></span>
          </button>
          <button className="icon" aria-label={`Remove ${song!.title} from the queue`} onClick={() => dropFromQueue(id)}><X /></button>
        </li>
      ))}
    </ol>
  );
}

const Artist = ({ song }: { song: Song }) => (
  <a className="artist-card" href={`#/artist/${slug(song.artist)}`}>
    <span className="row-art round"><Cover song={song} /></span>
    <span className="grow"><strong>{song.artist}</strong><span className="track-sub wrap">{aboutArtist(song.artist) || 'Go to artist'}</span></span>
  </a>
);

/** The right column on a wide screen: the current song, its artist and what comes next. */
export function NowPanel({ onClose }: { onClose: () => void }) {
  const song = useCurrentSong();
  const { from } = usePlayer();
  if (!song) return null;
  return (
    <aside className="now" aria-label="Now playing">
      <header><h2 className="grow">{from?.name ?? 'Now playing'}</h2><button className="icon" onClick={onClose} aria-label="Close this column"><X /></button></header>
      <div className="now-disc" style={{ background: song.colors[0], '--ground': song.colors[0], color: textOn(song.colors[0]) } as CSSProperties}>
        <span className="needle" aria-hidden="true" /><Disc key={song.id} song={song} live />
      </div>
      <div className="now-title">
        <div className="grow"><a className="now-name" href="#/playing">{song.title}</a><a className="track-sub" href={`#/artist/${slug(song.artist)}`}>{song.artist}</a></div>
        <LikeButton song={song} />
      </div>
      <Artist song={song} />
      <h2>Up next</h2>
      <Queue />
    </aside>
  );
}

export function PlayerScreen() {
  const song = useCurrentSong();
  const { from } = usePlayer();
  useTitle(song?.title ?? 'Player');
  if (!song) {
    return <div className="page"><h1>Nothing is playing</h1><p><a className="btn" href="#/">Pick a song on Home</a></p></div>;
  }
  return (
    <div className="player" style={{ '--ground': song.colors[0], color: textOn(song.colors[0]) } as CSSProperties}>
      <header>
        <button className="icon" onClick={() => back('/')} aria-label="Minimise the player"><ChevronDown /></button>
        <p className="grow">{from && !from.to.startsWith('/#') ? <><span>Playing from {from.kind.toLowerCase()}</span><a href={`#${from.to}`}>{from.name}</a></> : <a href="#/">Now playing</a>}</p>
        <button className="icon" aria-label="Options for this song" onClick={(e) => openDialog(<SongMenu song={song} />, anchorOf(e))}><MoreHorizontal /></button>
      </header>
      <div className="player-main">
        <div className="deck"><span className="needle" aria-hidden="true" /><Disc key={song.id} song={song} live /></div>
        <div className="player-panel">
          <div className="player-title">
            <div className="grow"><h1>{song.title}</h1><a href={`#/artist/${slug(song.artist)}`}>{song.artist}</a></div>
            <LikeButton song={song} />
          </div>
          <Seek song={song} />
          <Controls />
        </div>
      </div>
      <div className="player-more">
        <section><h2>Up next</h2><Queue /></section>
        <section><h2>About the artist</h2><Artist song={song} /></section>
      </div>
    </div>
  );
}
