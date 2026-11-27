const DEFAULT_PUBLIC_APP_URL = 'https://moodsonix-web2-0.vercel.app';

const rawOverride =
  (typeof import.meta !== 'undefined' &&
    import.meta.env &&
    import.meta.env.VITE_PUBLIC_APP_URL) ||
  (typeof process !== 'undefined' &&
    process.env &&
    (process.env.VITE_PUBLIC_APP_URL || process.env.PUBLIC_APP_URL)) ||
  '';

const normalizedOverride = String(rawOverride).trim().replace(/\/+$/, '');

export const PUBLIC_APP_URL =
  normalizedOverride && /^https?:\/\//i.test(normalizedOverride)
    ? normalizedOverride
    : DEFAULT_PUBLIC_APP_URL;
