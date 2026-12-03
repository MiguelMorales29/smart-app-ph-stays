import { describe, expect, it } from 'vitest';

import {
  appIconSpec,
  IOS_SCREENS,
  nameInitials,
  parseSplashSize,
  splashSizeName,
} from './app-icons.js';

describe('app icons and launch pictures', () => {
  it('names every iPhone launch picture and reads it back', () => {
    for (const screen of IOS_SCREENS) {
      expect(parseSplashSize(splashSizeName(screen))).not.toBeNull();
    }
    expect(parseSplashSize('999x999')).toBeNull();
  });

  it('keeps maskable logos inside the safe zone and makes initials', () => {
    expect(appIconSpec('maskable-512.png')?.logoScale).toBeLessThanOrEqual(0.8);
    expect(appIconSpec('nope.png')).toBeNull();
    expect(nameInitials("Tita Lorna's Dorm")).toBe('TL');
    expect(nameInitials('  ')).toBe('?');
  });
});
