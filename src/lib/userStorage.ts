// Centralized per-user and guest localStorage helpers.
// Every per-user key is strictly namespaced as:
//   moodsonix:<userId>:<name>
// Guest keys are strictly namespaced as:
//   moodsonix:guest:<name>

export const GUEST_SCOPE = 'guest';

export function getUserScope(userId?: string | null): string {
  return userId && userId.trim() ? userId.trim() : GUEST_SCOPE;
}

export function userStorageKey(userIdOrScope: string | null | undefined, name: string): string {
  const scope = getUserScope(userIdOrScope);
  return `moodsonix:${scope}:${name}`;
}

export function readUserJson<T>(
  userIdOrScope: string | null | undefined,
  name: string,
  fallback: T
): T {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(userStorageKey(userIdOrScope, name));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeUserJson<T>(
  userIdOrScope: string | null | undefined,
  name: string,
  value: T
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(userStorageKey(userIdOrScope, name), JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function readUserString(
  userIdOrScope: string | null | undefined,
  name: string
): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return window.localStorage.getItem(userStorageKey(userIdOrScope, name));
  } catch {
    return null;
  }
}

export function writeUserString(
  userIdOrScope: string | null | undefined,
  name: string,
  value: string
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(userStorageKey(userIdOrScope, name), value);
  } catch {}
}

export function removeUserKey(userIdOrScope: string | null | undefined, name: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(userStorageKey(userIdOrScope, name));
  } catch {}
}

/**
 * Clears all cached localStorage keys belonging to a specific userId (e.g. on logout or account switch).
 * Never touches other users' keys or device-global UI settings.
 */
export function clearUserCachedStorage(userId: string | null | undefined): void {
  if (!userId || userId === GUEST_SCOPE) return;
  if (typeof window === 'undefined' || !window.localStorage) return;
  const prefix = `moodsonix:${userId}:`;
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        keysToDelete.push(key);
      }
    }
    for (const key of keysToDelete) {
      window.localStorage.removeItem(key);
    }
  } catch {}
}

/**
 * Clears guest library mergeable data (liked songs, followed artists, playlists) after merging into an account.
 */
export function clearGuestLibraryStorage(): void {
  removeUserKey(GUEST_SCOPE, 'liked_songs');
  removeUserKey(GUEST_SCOPE, 'followed_artists');
  removeUserKey(GUEST_SCOPE, 'playlists');
}

const LEGACY_MIGRATED_FLAG = 'moodsonix:legacy_migrated_v1';

/**
 * Migrates legacy un-namespaced global keys (e.g. likedSongs, moodsonix_liked,
 * moodsonix_followed_artists, moodsonix_history, moodsonix_queue, etc.) ONCE into
 * the current user's namespace, then deletes all legacy global keys.
 */
export function migrateLegacyGlobalKeys(targetUserId?: string | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (window.localStorage.getItem(LEGACY_MIGRATED_FLAG) === 'true') {
      return;
    }

    const scope = getUserScope(targetUserId);

    const perUserMappings: Array<{ oldKeys: string[]; newName: string; guestOnly?: boolean }> = [
      { oldKeys: ['moodsonix_liked', 'likedSongs'], newName: 'liked_songs' },
      { oldKeys: ['moodsonix_followed_artists', 'followedArtists'], newName: 'followed_artists' },
      { oldKeys: ['moodsonix_history', 'listeningHistory'], newName: 'history' },
      { oldKeys: ['moodsonix_queue'], newName: 'queue' },
      { oldKeys: ['moodsonix_last_song'], newName: 'last_song' },
      { oldKeys: ['moodsonix_data_usage_v1'], newName: 'data_usage' },
      { oldKeys: ['moodsonix_local_playlists'], newName: 'playlists', guestOnly: true },
      { oldKeys: ['moodsonix_guest_searches'], newName: 'searches', guestOnly: true },
      { oldKeys: ['moodsonix_guest_id'], newName: 'id', guestOnly: true },
      { oldKeys: ['moodsonix_guest_name'], newName: 'name', guestOnly: true },
      { oldKeys: ['moodsonix_guest_mode'], newName: 'dismissed', guestOnly: true }
    ];

    for (const mapping of perUserMappings) {
      const destScope = mapping.guestOnly ? GUEST_SCOPE : scope;
      const destKey = userStorageKey(destScope, mapping.newName);
      const alreadyHasDest = window.localStorage.getItem(destKey) !== null;

      for (const oldKey of mapping.oldKeys) {
        const raw = window.localStorage.getItem(oldKey);
        if (raw !== null) {
          if (!alreadyHasDest && window.localStorage.getItem(destKey) === null) {
            window.localStorage.setItem(destKey, raw);
          }
          window.localStorage.removeItem(oldKey);
        }
      }
    }

    // Migrate old per-user cloud sync prompted keys: moodsonix_cloud_sync_prompted_<uid>
    const allKeys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k) allKeys.push(k);
    }
    for (const k of allKeys) {
      if (k.startsWith('moodsonix_cloud_sync_prompted_')) {
        const uid = k.replace('moodsonix_cloud_sync_prompted_', '').trim();
        const val = window.localStorage.getItem(k);
        if (uid && val !== null) {
          const destKey = userStorageKey(uid, 'cloud_sync_prompted');
          if (window.localStorage.getItem(destKey) === null) {
            window.localStorage.setItem(destKey, val);
          }
        }
        window.localStorage.removeItem(k);
      }
    }

    window.localStorage.setItem(LEGACY_MIGRATED_FLAG, 'true');
  } catch {
    // Ignore storage errors
  }
}
