/**
 * Tiny persistent cache for page data.
 *
 * Pages hydrate from localStorage first (instant paint, no spinner) and then
 * revalidate in the background. Values are stored as raw JSON so existing
 * readers (course details, offline downloads) keep working unchanged. A
 * separate `::cached_at` key records when a value was saved, which lets a page
 * skip network requests while the cache is still fresh.
 */

const TIMESTAMP_SUFFIX = '::cached_at';

export const CACHE_KEYS = {
  homepage: 'twige_cache_homepage',
  courses: 'twige_cached_all_courses',
  enrollments: 'twige_cache_enrollments',
  course: (id) => `twige_course_meta_${id}`,
};

export function cacheWrite(key, data) {
  if (!key || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
    window.localStorage.setItem(`${key}${TIMESTAMP_SUFFIX}`, String(Date.now()));
  } catch (_) {
    // Storage can be full or unavailable (private mode) — caching is optional.
  }
}

export function cacheRead(key, fallback = null) {
  if (!key || typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

export function cacheSavedAt(key) {
  if (!key || typeof window === 'undefined') return 0;
  const value = Number(window.localStorage.getItem(`${key}${TIMESTAMP_SUFFIX}`) || 0);
  return Number.isFinite(value) ? value : 0;
}

/** True when a value exists and was saved less than `maxAgeMs` ago. */
export function cacheIsFresh(key, maxAgeMs = 5 * 60 * 1000) {
  const savedAt = cacheSavedAt(key);
  return Boolean(savedAt) && Date.now() - savedAt < maxAgeMs;
}

export function cacheRemove(key) {
  if (!key || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
    window.localStorage.removeItem(`${key}${TIMESTAMP_SUFFIX}`);
  } catch (_) {}
}
