import { vi } from 'vitest';

/**
 * Makes every CSS media query match, so MUI's useMediaQuery reports a small
 * screen. jsdom has no matchMedia, which otherwise means "desktop".
 * Undo it with vi.unstubAllGlobals().
 */
export function useSmallScreen(): void {
  vi.stubGlobal(
    'matchMedia',
    (query: string): MediaQueryList =>
      ({
        matches: true,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}
