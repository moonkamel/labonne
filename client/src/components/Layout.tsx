import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';
import { formatInt } from '../lib/rarity';

const NAV = [
  { to: '/', label: 'Boutique', icon: '🎴' },
  { to: '/collection', label: 'Collection', icon: '🗂️' },
  { to: '/albums', label: 'Albums', icon: '🏆' },
  { to: '/bourse', label: 'Bourse', icon: '🪙' },
  { to: '/echanges', label: 'Échanges', icon: '🔁' },
];

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col pb-20 sm:pb-0">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-table/85 px-4 py-3 backdrop-blur">
        <div className="font-serif text-lg font-bold leading-none tracking-wide text-white sm:text-xl">
          TIMBRES <span className="text-gold">MASTERS</span>
        </div>
        <nav className="hidden gap-1 sm:flex">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end className={({ isActive }) => `rounded-full px-3 py-1.5 text-sm font-semibold ${isActive ? 'bg-gold text-ink' : 'text-muted hover:text-white'}`}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        {user && (
          <div className="flex items-center gap-2 text-sm">
            <span className="chip rounded-full px-2.5 py-1 font-bold text-gold" title="Pièces">
              🪙 {formatInt(user.coins)}
            </span>
            {user.freeBoosters > 0 && (
              <span className="rounded-full bg-stamp-red px-2.5 py-1 font-bold text-white" title="Boosters gratuits">
                🎁 {user.freeBoosters}
              </span>
            )}
            <button onClick={logout} className="text-xs text-muted underline" title={`Connecté : ${user.username}`}>
              Quitter
            </button>
          </div>
        )}
      </header>
      <main className="flex-1 px-4 py-5">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-table/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end className={({ isActive }) => `flex flex-col items-center py-2 text-[11px] ${isActive ? 'font-bold text-gold' : 'text-muted'}`}>
            <span className="text-xl leading-none">{n.icon}</span>
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
