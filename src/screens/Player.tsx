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
        aria-label="Tua bài" aria-valuetext={`${clock(t)} trên ${clock(song.duration)}`}
      />
      <span>{clock(song.duration)}</span>
    </div>
  );
}

function PlayButton({ className = 'icon play' }: { className?: string }) {
  const { playing } = usePlayer();
  return <button className={className} onClick={toggle} aria-label={playing ? 'Tạm dừng' : 'Phát'}>{playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button>;
}

function Controls() {
  const { shuffle, repeat } = usePlayer();
  const mode = { off: 'Lặp lại: tắt', all: 'Lặp lại: cả danh sách', one: 'Lặp lại: một bài' }[repeat];
  return (
    <div className="controls">
      <button className="icon mode" aria-pressed={shuffle} onClick={toggleShuffle} aria-label="Phát ngẫu nhiên" title="Phát ngẫu nhiên"><Shuffle /></button>
      <button className="icon" onClick={prev} aria-label="Bài trước"><SkipBack fill="currentColor" /></button>
      <PlayButton />
      <button className="icon" onClick={() => next()} aria-label="Bài sau"><SkipForward fill="currentColor" /></button>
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
        className="icon" aria-label={volume ? 'Tắt tiếng' : 'Bật tiếng'}
        onClick={() => {
          if (volume) before = volume;
          setVolume(volume ? 0 : before);
        }}
      >
        {volume ? <Volume2 /> : <VolumeX />}
      </button>
      <input type="range" min={0} max={1} step={0.05} value={volume} style={{ '--p': `${volume * 100}%` } as CSSProperties} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Âm lượng" />
    </div>
  );
}

/** Thanh phát nhạc dưới cùng trên màn hình rộng. */
export function PlayerBar({ panel, onPanel }: { panel: boolean | null; onPanel: () => void }) {
  const song = useCurrentSong();
  if (!song) return <section className="bar empty-bar" aria-label="Trình phát"><p className="muted">Chọn một bài để bắt đầu nghe.</p></section>;
  return (
    <section className="bar" aria-label="Trình phát">
      <div className="bar-song">
        <a href="#/dang-nghe" className="thumb" aria-label="Mở trình phát lớn"><Cover song={song} /></a>
        <div className="grow">
          <a className="track-title" href="#/dang-nghe">{song.title}</a>
          <a className="track-sub" href={`#/nghe-si/${slug(song.artist)}`}>{song.artist}</a>
        </div>
        <LikeButton song={song} />
      </div>
      <div className="bar-main"><Controls /><Seek song={song} /></div>
      <div className="bar-side">
        {panel !== null && <button className="icon mode" aria-pressed={panel} onClick={onPanel} aria-label="Hiện bài đang phát và hàng chờ" title="Đang phát"><ListMusic /></button>}
        <Volume />
        <a className="icon" href="#/dang-nghe" aria-label="Toàn màn hình" title="Toàn màn hình"><Maximize2 /></a>
      </div>
    </section>
  );
}

/** Thanh phát nhạc nổi trên điện thoại. */
export function MiniPlayer() {
  const song = useCurrentSong();
  const t = useNow();
  if (!song) return null;
  return (
    <section className="mini" aria-label="Trình phát" style={{ background: song.colors[0], color: textOn(song.colors[0]), '--like': 'currentColor' } as CSSProperties}>
      <a className="mini-song" href="#/dang-nghe" aria-label={`Mở trình phát: ${song.title}, ${song.artist}`}>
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
  if (!rest.length) return <p className="muted">Hết danh sách sau bài này.</p>;
  return (
    <ol className="queue">
      {rest.map(({ id, i, song }) => (
        <li key={id}>
          <button className="queue-play" onClick={() => jump(i)}>
            <span className="thumb"><Cover song={song!} /></span>
            <span className="grow"><span className="track-title">{song!.title}</span><span className="track-sub">{song!.artist}</span></span>
          </button>
          <button className="icon" aria-label={`Bỏ ${song!.title} khỏi hàng chờ`} onClick={() => dropFromQueue(id)}><X /></button>
        </li>
      ))}
    </ol>
  );
}

const Artist = ({ song }: { song: Song }) => (
  <a className="artist-card" href={`#/nghe-si/${slug(song.artist)}`}>
    <span className="row-art round"><Cover song={song} /></span>
    <span className="grow"><strong>{song.artist}</strong><span className="track-sub wrap">{aboutArtist(song.artist) || 'Mở trang nghệ sĩ'}</span></span>
  </a>
);

/** Cột phải trên màn hình rộng: bài đang phát, nghệ sĩ và các bài kế tiếp. */
export function NowPanel({ onClose }: { onClose: () => void }) {
  const song = useCurrentSong();
  const { from } = usePlayer();
  if (!song) return null;
  return (
    <aside className="now" aria-label="Đang phát">
      <header><h2 className="grow">{from?.name ?? 'Đang phát'}</h2><button className="icon" onClick={onClose} aria-label="Đóng cột này"><X /></button></header>
      <div className="now-disc" style={{ background: song.colors[0], '--ground': song.colors[0], color: textOn(song.colors[0]) } as CSSProperties}>
        <span className="needle" aria-hidden="true" /><Disc key={song.id} song={song} live />
      </div>
      <div className="now-title">
        <div className="grow"><a className="now-name" href="#/dang-nghe">{song.title}</a><a className="track-sub" href={`#/nghe-si/${slug(song.artist)}`}>{song.artist}</a></div>
        <LikeButton song={song} />
      </div>
      <Artist song={song} />
      <h2>Tiếp theo</h2>
      <Queue />
    </aside>
  );
}

export function PlayerScreen() {
  const song = useCurrentSong();
  const { from } = usePlayer();
  useTitle(song?.title ?? 'Trình phát');
  if (!song) {
    return <div className="page"><h1>Chưa phát bài nào</h1><p><a className="btn" href="#/">Chọn bài ở trang chủ</a></p></div>;
  }
  return (
    <div className="player" style={{ '--ground': song.colors[0], color: textOn(song.colors[0]) } as CSSProperties}>
      <header>
        <button className="icon" onClick={() => back('/')} aria-label="Thu nhỏ trình phát"><ChevronDown /></button>
        <p className="grow">{from && !from.to.startsWith('/#') ? <><span>Đang phát từ {from.kind.toLowerCase()}</span><a href={`#${from.to}`}>{from.name}</a></> : <a href="#/">Đang phát</a>}</p>
        <button className="icon" aria-label="Tuỳ chọn cho bài này" onClick={(e) => openDialog(<SongMenu song={song} />, anchorOf(e))}><MoreHorizontal /></button>
      </header>
      <div className="player-main">
        <div className="deck"><span className="needle" aria-hidden="true" /><Disc key={song.id} song={song} live /></div>
        <div className="player-panel">
          <div className="player-title">
            <div className="grow"><h1>{song.title}</h1><a href={`#/nghe-si/${slug(song.artist)}`}>{song.artist}</a></div>
            <LikeButton song={song} />
          </div>
          <Seek song={song} />
          <Controls />
        </div>
      </div>
      <div className="player-more">
        <section><h2>Tiếp theo</h2><Queue /></section>
        <section><h2>Về nghệ sĩ</h2><Artist song={song} /></section>
      </div>
    </div>
  );
}
