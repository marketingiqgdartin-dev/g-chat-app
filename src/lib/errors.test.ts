import { describe, expect, it } from 'vitest';

import { friendlyMessage } from './errors';

describe('friendlyMessage', () => {
  it('uses an Error message and falls back otherwise', () => {
    expect(friendlyMessage(new Error('Camera access is off'), 'Try again')).toBe('Camera access is off');
    expect(friendlyMessage('  Mic is busy  ', 'Try again')).toBe('Mic is busy');
    expect(friendlyMessage(null, 'Try again')).toBe('Try again');
    expect(friendlyMessage(new Error('   '), 'Try again')).toBe('Try again');
  });
});
