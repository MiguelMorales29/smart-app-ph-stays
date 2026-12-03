import { describe, expect, it } from 'vitest';

import { isPrivateUrl, keepsOffline } from './cache-rules';

describe('offline cache rules (PA-06)', () => {
  it('keeps property, unit, install and privacy pages', () => {
    expect(keepsOffline('/ulap-suites')).toBe(true);
    expect(keepsOffline('/ulap-suites/units/studio-fog')).toBe(true);
    expect(keepsOffline('/ulap-suites/install')).toBe(true);
    expect(keepsOffline('/ulap-suites/privacy')).toBe(true);
  });

  it('never keeps booking, account, preview or token pages', () => {
    for (const path of [
      '/ulap-suites/book',
      '/ulap-suites/account',
      '/ulap-suites/find',
      '/ulap-suites/preview',
      '/editor/ulap-suites',
      '/ulap-suites/t/abc',
    ]) {
      expect(keepsOffline(path)).toBe(false);
      expect(isPrivateUrl(new URL(`https://x.test${path}`))).toBe(true);
    }
    expect(isPrivateUrl(new URL('https://x.test/ulap-suites?token=1'))).toBe(true);
    expect(isPrivateUrl(new URL('https://x.test/serwist/sw.js'))).toBe(true);
  });
});
