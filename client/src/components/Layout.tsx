import { AnimatePresence, motion } from 'framer-motion';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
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
  const { pathname } = useLocation();
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col pb-24 sm:pb-0">
      <div className="aurora" aria-hidden>
        <i />
        <i />
        <i />
      </div>
      <header className="sticky top-0 z-30 px-3 pt-3">
        <div className="panel flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5">
          <NavLink to="/" className="font-serif text-base font-black uppercase leading-none tracking-tight sm:text-lg">
            Timbres <span className="text-gradient">Masters</span>
          </NavLink>
          <nav className="hidden gap-1 sm:flex">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end className={({ isActive }) => `relative rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors ${isActive ? 'text-ink' : 'text-muted hover:text-white'}`}>
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-gradient-to-r from-gold to-[#ff9a3d]" transition={{ type: 'spring', damping: 22, stiffness: 300 }} />}
                    <span className="relative">{n.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          {user && (
            <div className="flex items-center gap-2 text-sm">
              <span className="chip flex items-center gap-1 overflow-hidden whitespace-nowrap rounded-full px-2.5 py-1 font-extrabold text-gold" title="Pièces">
                🪙
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={user.coins} initial={{ y: -14, opacity: 0, scale: 1.4 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 14, opacity: 0 }} transition={{ type: 'spring', damping: 14 }}>
                    {formatInt(user.coins)}
                  </motion.span>
                </AnimatePresence>
              </span>
              {user.freeBoosters > 0 && (
                <motion.span animate={{ scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} className="whitespace-nowrap rounded-full bg-gradient-to-r from-neon-pink to-neon-violet px-2.5 py-1 font-extrabold text-white" title="Boosters gratuits">
                  🎁 {user.freeBoosters}
                </motion.span>
              )}
              <button onClick={logout} className="text-xs text-muted underline-offset-2 hover:underline" title={`Connecté : ${user.username}`}>
                Quitter
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="flex-1 px-4 py-5">
        <AnimatePresence mode="wait">
          <motion.div key={pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}>
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
      <nav className="fixed inset-x-3 bottom-3 z-30 sm:hidden">
        <div className="panel grid grid-cols-5 rounded-2xl !bg-[#140e30]/90 p-1 pb-[max(4px,env(safe-area-inset-bottom))]">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end className={({ isActive }) => `relative flex flex-col items-center rounded-xl py-1.5 text-[10px] font-bold ${isActive ? 'text-white' : 'text-muted'}`}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-xl bg-gradient-to-b from-neon-violet/60 to-neon-pink/40" transition={{ type: 'spring', damping: 22, stiffness: 300 }} />}
                  <motion.span className="relative text-xl leading-none" animate={{ scale: isActive ? 1.2 : 1, y: isActive ? -2 : 0 }}>
                    {n.icon}
                  </motion.span>
                  <span className="relative mt-0.5">{n.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
