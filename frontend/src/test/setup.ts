import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// findBy* and waitFor give up after 1 s by default. On the shared CI runner a page can take
// longer than that to load its data, which failed correct tests at random; 5 s stays well
// inside the 15 s per-test limit while a genuinely missing element still fails the test.
configure({ asyncUtilTimeout: 5000 });

// Unmount whatever a test rendered so the next test starts from an empty page.
afterEach(() => {
  cleanup();
});
