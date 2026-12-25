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
    case 'search': return <Search />;
    case 'library': return <LibraryScreen />;
    case 'album':
    case 'playlist':
    case 'artist':
    case 'genre':
    case 'liked':
    case 'my-music': return <Collection path={route} key={route} />;
    case 'profile': return <Profile />;
    case 'settings': return <Settings />;
    case 'notifications': return <Notices />;
    case 'playing': return <PlayerScreen />;
    default: return <Missing />;
  }
}

function UserMenu() {
  const user = useUser()!;
  return (
    <>
      <DialogTitle>{user.name}</DialogTitle>
      <ul className="menu">
        <li><button data-first onClick={() => go('/profile')}><User /> Profile</button></li>
        <li><button onClick={() => go('/settings')}><Gear /> Settings</button></li>
        <li><button onClick={() => { closeDialog(); void leave(); location.hash = '/'; }}><LogOut /> Log out</button></li>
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
        <a className="icon home" href="#/" aria-label="Home" aria-current={route === '/' ? 'page' : undefined}><House /></a>
        <SearchBox auto />
      </div>
      <div className="top-end">
        <Bell />
        <button className="icon" aria-label="Your account" onClick={(e) => openDialog(<UserMenu />, anchorOf(e))}><Avatar user={user} /></button>
      </div>
    </header>
  );
}

const tabs = [
  { to: '/', name: 'Home', Icon: House, under: ['', 'album', 'artist', 'notifications'] },
  { to: '/search', name: 'Search', Icon: Glass, under: ['search', 'genre'] },
  { to: '/library', name: 'Library', Icon: Shelf, under: ['library', 'profile', 'settings', 'liked', 'playlist', 'my-music'] },
];

function Tabs({ route }: { route: string }) {
  const here = route.split('/')[1];
  return (
    <nav className="tabs" aria-label="Main">
      {tabs.map(({ to, name, Icon, under }) => (
        <a key={to} href={`#${to}`} className="tab" aria-current={under.includes(here) ? 'page' : undefined}><Icon /><span>{name}</span></a>
      ))}
      <button className="tab" onClick={() => openDialog(<CreateMenu />)}><Plus /><span>Create</span></button>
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
  const full = route === '/playing';
  const showPanel = roomy && panel && !!song;

  useEffect(() => watch(main.current), []);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Keep the cursor in the search box while the person is typing there.
    if (settle(route) && !document.activeElement?.closest('.top .searchbar')) main.current?.focus({ preventScroll: true });
  }, [route]);

  // The last song may be one of the person's own or from the shared library, so try again once those lists arrive.
  useEffect(restore, [mine.length > 0, shared.length > 0]);

  const flip = () => {
    localStorage.setItem('m143.panel', panel ? 'off' : 'on');
    setPanel(!panel);
  };

  return (
    <div className={`app${full ? ' full' : ''}${showPanel ? ' with-now' : ''}`}>
      {wide && !full && <TopBar route={route} />}
      {wide && !full && <aside className="side" aria-label="Library"><Library side /></aside>}
      <main ref={main} tabIndex={-1}><Screen route={route} /></main>
      {!full && showPanel && <NowPanel onClose={flip} />}
      {!full && (wide
        ? <PlayerBar panel={roomy ? panel : null} onPanel={flip} />
        : <div className="dock"><MiniPlayer /><Tabs route={route} /></div>)}
    </div>
  );
}

/** Tells the person when something breaks, instead of leaving a blank page. */
class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="page">
        <h1>Something went wrong</h1>
        <p>Your music and playlists are safe. Reload the page to keep listening.</p>
        <p><button className="btn" onClick={() => location.reload()}>Reload page</button></p>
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
      {phase === 'loading' ? <div className="splash"><img src="./icons/logo.svg" alt="Opening Moozik App" width="148" height="148" /></div>
        : user ? <Shell key={user.id} /> : <Auth />}
      <DialogHost />
      <Toast />
    </Guard>
  );
}
