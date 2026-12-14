import React from 'react';
import { useQueue } from '../../context/QueueContext';
import { usePlaylists } from '../../context/PlaylistContext';
import { cn } from '../../lib/utils';
import { Home, Globe, Search, Heart, User } from 'lucide-react';

interface MobileNavProps {
  currentPage: string;
  onNavigate: (page: string) => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ currentPage, onNavigate }) => {
  const { likedSongs, followedArtists } = useQueue();
  const { myPlaylists } = usePlaylists();

  const totalLibraryCount =
    likedSongs.length + myPlaylists.length + followedArtists.length;

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Globe },
    { id: 'search', label: 'Search', icon: Search },
    {
      id: 'liked',
      label: 'Library',
      icon: Heart,
      badge: totalLibraryCount > 0 ? totalLibraryCount : undefined
    },
    { id: 'account', label: 'Settings', icon: User }
  ];

  return (
    <nav className="md:hidden fixed bottom-2 left-2.5 right-2.5 z-30 rounded-[26px] bg-[var(--surface-glass)] backdrop-blur-2xl border border-[var(--border-color)] shadow-2xl px-2 py-1.5 flex items-center justify-around safe-bottom">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentPage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className={cn(
              'flex flex-col items-center justify-center py-1.5 px-3 rounded-full transition-all duration-200 relative cursor-pointer',
              isActive
                ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold glow-accent-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            )}
          >
            <div className="relative">
              <Icon className="w-4 h-4" />
              {item.badge !== undefined && (
                <span
                  className={cn(
                    'absolute -top-1.5 -right-2.5 px-1 min-w-3.5 h-3.5 rounded-full font-mono text-[9px] font-bold flex items-center justify-center tabular-nums',
                    isActive
                      ? 'bg-black/20 text-[var(--on-accent)]'
                      : 'bg-[var(--accent)] text-[var(--on-accent)]'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </div>
            <span className="text-[10px] mt-0.5 leading-none">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
