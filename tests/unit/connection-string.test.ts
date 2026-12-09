import { describe, expect, it } from 'vitest';
import { withExplicitVerifyFull } from '@/server/db/connection-string';

describe('withExplicitVerifyFull', () => {
  it('spells out verify-full for modes pg already treats as verify-full', () => {
    expect(
      withExplicitVerifyFull(
        'postgresql://u:p@h/db?sslmode=require&channel_binding=require',
      ),
    ).toBe('postgresql://u:p@h/db?sslmode=verify-full&channel_binding=require');
    expect(
      withExplicitVerifyFull('postgresql://u:p@h/db?x=1&sslmode=prefer'),
    ).toBe('postgresql://u:p@h/db?x=1&sslmode=verify-full');
  });

  it('never changes other modes or URLs without sslmode', () => {
    expect(withExplicitVerifyFull('postgres://u:p@localhost/db')).toBe(
      'postgres://u:p@localhost/db',
    );
    expect(withExplicitVerifyFull('postgres://u:p@h/db?sslmode=disable')).toBe(
      'postgres://u:p@h/db?sslmode=disable',
    );
    expect(
      withExplicitVerifyFull('postgres://u:p@h/db?sslmode=verify-full'),
    ).toBe('postgres://u:p@h/db?sslmode=verify-full');
  });
});
