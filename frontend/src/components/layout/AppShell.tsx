import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { Button } from '../ui/Button';

export function AppShell() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-surface-primary text-text-primary">
      <header className="border-b border-border-subtle bg-surface-elevated">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <NavLink to="/events" className="text-base font-semibold tracking-tight text-text-primary">
              Event Ticket Booking
            </NavLink>
            <nav aria-label="Main navigation" className="flex items-center gap-1">
              <NavLink
                to="/events"
                className={({ isActive }) =>
                  `rounded-sm px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-surface-secondary text-accent-primary'
                      : 'text-text-secondary hover:bg-surface-secondary hover:text-text-primary'
                  }`
                }
              >
                Events
              </NavLink>
              <NavLink
                to="/bookings"
                className={({ isActive }) =>
                  `rounded-sm px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-surface-secondary text-accent-primary'
                      : 'text-text-secondary hover:bg-surface-secondary hover:text-text-primary'
                  }`
                }
              >
                My Bookings
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <span className="text-sm text-text-secondary">{user.name}</span>
            ) : null}
            <Button variant="secondary" size="sm" onClick={logout}>
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
