import { House, Library as Shelf, LogOut, Plus, Search as Glass, Settings as Gear, User } from 'lucide-react';
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { Avatar } from './components/Avatar';
import { Bell } from './components/Bell';
import { anchorOf, closeDialog, DialogHost, DialogTitle, openDialog } from './components/dialog';
import { CreateMenu } from './components/songs';
import { leave, restore, stop, toggle, useCurrentSong } from './player';
import { go, settle, useMedia, useRoute, watch } from './router';
import { Auth } from './screens/Auth';
import { Collection, Missing } from './screens/Collection';
import { Home } from './screens/Home';
import { Library, LibraryScreen } from './screens/Library';
import { Notices } from './screens/Notices';
import { MiniPlayer, NowPanel, PlayerBar, PlayerScreen } from './screens/Player';
import { Profile } from './screens/Profile';
import { Search, SearchBox } from './screens/Search';
import { Settings } from './screens/Settings';
import { useStore, useUser } from './store';

function Screen({ route }: { route: string }) {
  switch (route.split('/')[1]) {
    case '': return <Home />;
    case 'tim': return <Search />;
    case 'thu-vien': return <LibraryScreen />;
    case 'album':
    case 'playlist':
    case 'nghe-si':
    case 'the-loai':
    case 'yeu-thich':
    case 'nhac-cua-toi': return <Collection path={route} key={route} />;
    case 'ca-nhan': return <Profile />;
    case 'cai-dat': return <Settings />;
    case 'thong-bao': return <Notices />;
    case 'dang-nghe': return <PlayerScreen />;
    default: return <Missing />;
  }
}

function UserMenu() {
  const user = useUser()!;
  return (
    <>
      <DialogTitle>{user.name}</DialogTitle>
      <ul className="menu">
        <li><button data-first onClick={() => go('/ca-nhan')}><User /> Hồ sơ</button></li>
        <li><button onClick={() => go('/cai-dat')}><Gear /> Cài đặt</button></li>
        <li><button onClick={() => { closeDialog(); void leave(); location.hash = '/'; }}><LogOut /> Đăng xuất</button></li>
      </ul>
    </>
  );
}

function TopBar({ route }: { route: string }) {
  const user = useUser()!;
  return (
    <header className="top">
      <a className="logo" href="#/"><img src="./icons/logo.svg" alt="" width="36" height="36" /><span className="wordmark">Moozik App</span></a>
      <div className="top-mid">
        <a className="icon home" href="#/" aria-label="Trang chủ" aria-current={route === '/' ? 'page' : undefined}><House /></a>
        <SearchBox auto />
      </div>
      <div className="top-end">
        <Bell />
        <button className="icon" aria-label="Tài khoản của bạn" onClick={(e) => openDialog(<UserMenu />, anchorOf(e))}><Avatar user={user} /></button>
      </div>
    </header>
  );
}

const tabs = [
  { to: '/', name: 'Trang chủ', Icon: House, under: ['', 'album', 'nghe-si', 'thong-bao'] },
  { to: '/tim', name: 'Tìm kiếm', Icon: Glass, under: ['tim', 'the-loai'] },
  { to: '/thu-vien', name: 'Thư viện', Icon: Shelf, under: ['thu-vien', 'ca-nhan', 'cai-dat', 'yeu-thich', 'playlist', 'nhac-cua-toi'] },
];

function Tabs({ route }: { route: string }) {
  const here = route.split('/')[1];
  return (
    <nav className="tabs" aria-label="Chính">
      {tabs.map(({ to, name, Icon, under }) => (
        <a key={to} href={`#${to}`} className="tab" aria-current={under.includes(here) ? 'page' : undefined}><Icon /><span>{name}</span></a>
      ))}
      <button className="tab" onClick={() => openDialog(<CreateMenu />)}><Plus /><span>Tạo</span></button>
    </nav>
  );
}

function Toast() {
  const { toast } = useStore();
  return <div className="toast-host" role="status">{toast && <p key={toast.key} className="toast">{toast.text}</p>}</div>;
}

function Shell() {
  const route = useRoute();
  const { mine, shared } = useStore();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const wide = useMedia('(min-width: 900px)');
  const roomy = useMedia('(min-width: 1180px)');
  const [panel, setPanel] = useState(() => localStorage.getItem('m143.panel') !== 'off');
  const song = useCurrentSong();
  const full = route === '/dang-nghe';
  const showPanel = roomy && panel && !!song;

  useEffect(() => watch(main.current), []);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Đang gõ ở ô tìm kiếm thì giữ nguyên con trỏ ở đó.
    if (settle(route) && !document.activeElement?.closest('.top .searchbar')) main.current?.focus({ preventScroll: true });
  }, [route]);

  // Bài nghe dở có thể nằm trong nhạc tự thêm hoặc kho chung, nên thử lại khi các danh sách đó tải xong.
  useEffect(restore, [mine.length > 0, shared.length > 0]);

  const flip = () => {
    localStorage.setItem('m143.panel', panel ? 'off' : 'on');
    setPanel(!panel);
  };

  return (
    <div className={`app${full ? ' full' : ''}${showPanel ? ' with-now' : ''}`}>
      {wide && !full && <TopBar route={route} />}
      {wide && !full && <aside className="side" aria-label="Thư viện"><Library side /></aside>}
      <main ref={main} tabIndex={-1}><Screen route={route} /></main>
      {!full && showPanel && <NowPanel onClose={flip} />}
      {!full && (wide
        ? <PlayerBar panel={roomy ? panel : null} onPanel={flip} />
        : <div className="dock"><MiniPlayer /><Tabs route={route} /></div>)}
    </div>
  );
}

/** Có lỗi bất ngờ thì báo cho người dùng biết, thay vì để trang trắng. */
class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="page">
        <h1>App gặp trục trặc</h1>
        <p>Nhạc và playlist của bạn vẫn được giữ. Tải lại trang để nghe tiếp.</p>
        <p><button className="btn" onClick={() => location.reload()}>Tải lại trang</button></p>
      </main>
    );
  }
}

export function App() {
  const { phase, user } = useStore();

  useEffect(() => {
    if (phase === 'out') stop();
  }, [phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || (e.target as Element).closest('input, select, button, a, dialog')) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <Guard>
      {phase === 'loading' ? <div className="splash"><img src="./icons/logo.svg" alt="Đang mở Moozik App" width="148" height="148" /></div>
        : user ? <Shell key={user.id} /> : <Auth />}
      <DialogHost />
      <Toast />
    </Guard>
  );
}
