import { describe, expect, it } from 'vitest';
import {
  can,
  hasAnyRelationship,
  type Access,
  type Capability,
} from '@/server/authz/policy';

describe('central access policy matrix (P4.3 / T-UNIT-POLICY)', () => {
  const cases: Array<{
    name: string;
    access: Access;
    expected: Record<Capability, boolean>;
    related: boolean;
  }> = [
    {
      name: 'Owner',
      access: { isOwner: true, isAdmin: false, share: null },
      expected: {
        read_metadata: true,
        view: true,
        download: true,
        manage: true,
      },
      related: true,
    },
    {
      name: 'Admin (not owner, not shared)',
      access: { isOwner: false, isAdmin: true, share: null },
      expected: {
        read_metadata: true,
        view: false,
        download: false,
        manage: true,
      },
      related: true,
    },
    {
      name: 'Share = download',
      access: { isOwner: false, isAdmin: false, share: 'download' },
      expected: {
        read_metadata: true,
        view: true,
        download: true,
        manage: false,
      },
      related: true,
    },
    {
      name: 'Share = view',
      access: { isOwner: false, isAdmin: false, share: 'view' },
      expected: {
        read_metadata: true,
        view: true,
        download: false,
        manage: false,
      },
      related: true,
    },
    {
      name: 'No relationship',
      access: { isOwner: false, isAdmin: false, share: null },
      expected: {
        read_metadata: false,
        view: false,
        download: false,
        manage: false,
      },
      related: false,
    },
  ];

  for (const c of cases) {
    it(`enforces exact capabilities for: ${c.name}`, () => {
      expect(hasAnyRelationship(c.access)).toBe(c.related);
      expect(can(c.access, 'read_metadata')).toBe(c.expected.read_metadata);
      expect(can(c.access, 'view')).toBe(c.expected.view);
      expect(can(c.access, 'download')).toBe(c.expected.download);
      expect(can(c.access, 'manage')).toBe(c.expected.manage);
    });
  }
});
