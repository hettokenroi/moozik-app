type Note = [start: number, length: number, midi: number];

export interface Song {
  id: string;
  title: string;
  artist: string;
  genre: string;
  album?: string;
  colors: [ground: string, ink: string, hot: string];
  duration: number;
  /** Built-in songs have a fixed address, the rest come from Firebase Storage. */
  src?: string;
  notes?: Note[];
  peaks?: number[];
  size?: number;
  at?: number;
  /** The person's own music. */
  mine?: boolean;
  /** A song in the shared library, added by a manager. */
  shared?: boolean;
  /** The file is on Firebase Storage. */
  cloud?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  songs: string[];
  at: number;
}

export type Social = 'google' | 'facebook';

export interface User {
  id: string;
  name: string;
  email: string | null;
  verified: boolean;
  photo: string | null;
  hasPassword: boolean;
  linked: Social[];
}

export type Repeat = 'off' | 'all' | 'one';

/** Where a song is being played from, for example an album. */
export interface Place {
  kind: string;
  name: string;
  to: string;
}

export interface Last {
  id: string;
  at: number;
  list: string[];
  from: Place | null;
  when: number;
}

export interface UserData {
  /** Newest first. */
  likes: string[];
  /** Saved albums as "album:..." and followed artists as "artist:...". */
  saved: string[];
  playlists: Playlist[];
  plays: Record<string, number>;
  recent: string[];
  /** Links to the albums, playlists and artists played recently. */
  places: string[];
  last: Last | null;
  shuffle: boolean;
  repeat: Repeat;
  /** When the Notifications page was last opened. */
  seen: number;
}

export interface Notice {
  id: string;
  kind: 'welcome' | 'login' | 'password' | 'linked' | 'album';
  detail: string;
  at: number;
}
