import React from 'react';
import { useQueue } from '../../context/QueueContext';
import { usePlaylists } from '../../context/PlaylistContext';
import { useUser } from '../../context/UserContext';
import { cn } from '../../lib/utils';
import {
  Home,
  Globe,
  Search,
  ListMusic,
  Heart,
  User,
  Keyboard,
  FolderInput,
  Sliders,
  LogOut,
  LogIn,
  Activity
} from 'lucide-react';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { MoodsonixLogo } from '../common/MoodsonixLogo';

interface DesktopSidebarProps {
  currentPage: string;
  onNavigate: (page: string) => void;
  onOpenTools: () => void;
  onOpenPlaylistImporter: () => void;
  onOpenShortcuts: () => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  currentPage,
  onNavigate,
  onOpenTools,
  onOpenPlaylistImporter,
  onOpenShortcuts
}) => {
  const { queue, likedSongs, followedArtists } = useQueue();
  const { myPlaylists } = usePlaylists();
  const { user, setShowAuthModal, logout } = useUser();

  const totalLibraryCount =
    likedSongs.length + myPlaylists.length + followedArtists.length;

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Globe },
    { id: 'search', label: 'Search', icon: Search },
    {
      id: 'queue',
      label: 'Queue',
      icon: ListMusic,
      badge: queue.length > 0 ? queue.length : undefined
    },
    {
      id: 'liked',
      label: 'Library',
      icon: Heart,
      badge: totalLibraryCount > 0 ? totalLibraryCount : undefined
    },
    { id: 'data-usage', label: 'Data Usage', icon: Activity },
    { id: 'account', label: 'Settings', icon: User }
  ];

  return (
    <aside className="w-60 h-[calc(100vh-1.25rem)] m-2.5 rounded-[28px] flex flex-col bg-[var(--surface-glass)] backdrop-blur-2xl border border-[var(--border-color)] shadow-2xl p-4 select-none shrink-0 z-20">
      {/* Brand Header */}
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="flex items-center px-1.5 py-2 mb-4 cursor-pointer text-left group"
      >
        <MoodsonixLogo
          size="md"
          showWordmark
          showVersion
          subtitle="AI Music Stream"
        />
      </button>

      {/* Pill Navigation */}
      <nav className="space-y-1.5 mb-6">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={cn(
                'w-full flex items-center justify-between px-3.5 py-2.5 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer',
                isActive
                  ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold glow-accent-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]'
              )}
            >
              <div className="flex items-center gap-3">
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full font-mono text-[10px] tabular-nums',
                    isActive
                      ? 'bg-black/15 text-[var(--on-accent)] font-semibold'
                      : 'bg-[var(--surface-secondary)] text-[var(--text-muted)]'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Productivity & Tools Section */}
      <div className="pt-3 border-t border-[var(--border-color)] space-y-1 mb-auto">
        <span className="px-3.5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] block mb-2">
          Utilities
        </span>

        <button
          type="button"
          onClick={onOpenTools}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-full text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] transition-colors cursor-pointer"
        >
          <Sliders className="w-4 h-4 text-[var(--accent)]" />
          <span>Focus &amp; Ambient</span>
        </button>

        <button
          type="button"
          onClick={onOpenPlaylistImporter}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-full text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] transition-colors cursor-pointer"
        >
          <FolderInput className="w-4 h-4 text-[var(--accent)] opacity-85" />
          <span>Import Playlist</span>
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-full text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] transition-colors cursor-pointer"
        >
          <Keyboard className="w-4 h-4 text-[var(--text-muted)]" />
          <span>Shortcuts</span>
        </button>
      </div>

      {/* Footer Section: Install PWA + User profile */}
      <div className="pt-3 border-t border-[var(--border-color)] space-y-3">
        <PWAInstallButton />

        <div className="p-2.5 rounded-2xl bg-[var(--surface-secondary)]/85 border border-[var(--border-color)] flex items-center justify-between">
          <div
            onClick={() => onNavigate('account')}
            className="min-w-0 flex items-center gap-2.5 cursor-pointer flex-1"
          >
            <div className="w-8 h-8 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-color)] flex items-center justify-center text-xs font-semibold text-[var(--accent)] shrink-0 overflow-hidden">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                user.displayName.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate text-[var(--text-primary)]">
                {user.displayName}
              </p>
              <p className="text-[10px] text-[var(--text-muted)] truncate">
                {user.isGuest ? 'Guest Explorer' : user.email}
              </p>
            </div>
          </div>

          {user.isGuest ? (
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              title="Sign in"
              className="p-1.5 rounded-full text-[var(--accent)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-red-400 hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
