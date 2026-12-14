import type { Song, RepeatMode } from '../../../types/music';
import type { PlayerStyleId } from '../../../context/PlayerStyleContext';

export interface PlayerStyleMeta {
  id: PlayerStyleId;
  name: string;
  code: string;
  description: string;
}

export const PLAYER_STYLES: PlayerStyleMeta[] = [
  { id: 'flagship', name: 'Flagship', code: '01', description: 'Editorial cover & sheet' },
  { id: 'classic', name: 'Classic', code: '02', description: 'Square art & clean controls' },
  { id: 'vinyl', name: 'Vinyl', code: '03', description: 'Spinning turntable disc' },
  { id: 'ipod', name: 'iPod', code: '04', description: 'Retro click-wheel deck' },
  { id: 'poster', name: 'Poster', code: '05', description: 'Full-bleed gig poster' },
  { id: 'timeline', name: 'Timeline', code: '06', description: 'Scrub timeline & up next' },
  { id: 'lyrics', name: 'Lyrics', code: '07', description: 'Synced karaoke stage' },
  { id: 'bedside', name: 'Bedside', code: '08', description: 'Dim night clock mode' },
  { id: 'video', name: 'Video', code: '09', description: '16:9 video showcase' }
];

export interface PlayerStyleProps {
  currentSong: Song;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  repeatMode: RepeatMode;
  isShuffled: boolean;
  isVideoOpen: boolean;
  isDirectAudio: boolean;
  showEmbeddedVideo: boolean;
  togglePlay: () => void;
  seekTo: (seconds: number, fastSeek?: boolean) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  cycleRepeatMode: () => void;
  toggleShuffle: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  toggleVideo: () => void;
  setIsVideoOpen: (open: boolean) => void;
  liked: boolean;
  onToggleLike: () => void;
  onAddToPlaylist: () => void;
  onShare?: () => void;
  onDownload: () => void;
  isDownloading: boolean;
  queue: Song[];
  onPlayFromQueue: (song: Song, index: number) => void;
  onReorderQueue: (fromIndex: number, toIndex: number) => void;
  onRemoveFromQueue: (index: number) => void;
  onQueueDragStateChange: (isDragging: boolean) => void;
  onOpenQueue: () => void;
  onOpenSleepTimer: () => void;
  onOpenStylePicker: () => void;
  sleepTimerLabel: string | null;
  isSleepTimerActive: boolean;
  activeTab: 'track' | 'lyrics' | 'queue';
  setActiveTab: (tab: 'track' | 'lyrics' | 'queue') => void;
  setVideoSlotElement: (el: HTMLElement | null) => void;
  dragCursorClass: string;
}
