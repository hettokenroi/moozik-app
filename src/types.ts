type Note = [start: number, length: number, midi: number];

export interface Song {
  id: string;
  title: string;
  artist: string;
  genre: string;
  album?: string;
  colors: [ground: string, ink: string, hot: string];
  duration: number;
  /** Bài có sẵn trong app thì có địa chỉ cố định, bài khác lấy từ Firebase Storage. */
  src?: string;
  notes?: Note[];
  peaks?: number[];
  size?: number;
  at?: number;
  /** Nhạc riêng của người dùng. */
  mine?: boolean;
  /** Bài trong kho chung do người quản lý đưa lên. */
  shared?: boolean;
  /** File đã nằm trên Firebase Storage. */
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

/** Nơi một bài đang được phát từ đó, ví dụ một album. */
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
  /** Mới nhất đứng đầu. */
  likes: string[];
  /** "album:..." đã lưu và "artist:..." đang theo dõi. */
  saved: string[];
  playlists: Playlist[];
  plays: Record<string, number>;
  recent: string[];
  /** Đường dẫn các album, playlist, nghệ sĩ mới nghe. */
  places: string[];
  last: Last | null;
  shuffle: boolean;
  repeat: Repeat;
  /** Lần cuối mở trang Thông báo. */
  seen: number;
}

export interface Notice {
  id: string;
  kind: 'welcome' | 'login' | 'password' | 'linked' | 'album';
  detail: string;
  at: number;
}
