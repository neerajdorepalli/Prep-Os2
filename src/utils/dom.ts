/**
 * Safely scrolls the window back to the top without failing in test environments
 * where `window.scrollTo` may be unimplemented.
 */
export function scrollToTop(): void {
  if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') {
    return;
  }
  try {
    window.scrollTo({ top: 0, behavior: 'instant' });
  } catch {
    // Ignore unsupported scrollTo behavior in non-browser DOM shims
  }
}
