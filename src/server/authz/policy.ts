import 'server-only';

export type Capability = 'read_metadata' | 'view' | 'download' | 'manage';

export type Access = {
  isOwner: boolean;
  isAdmin: boolean;
  share: 'view' | 'download' | null;
};

export function can(access: Access, capability: Capability): boolean {
  switch (capability) {
    case 'manage':
      return access.isOwner || access.isAdmin;
    case 'download':
      // Admins cannot download content unless they own the document or hold a download share.
      return access.isOwner || access.share === 'download';
    case 'view':
      // Admins cannot view content unless they own the document or hold an active share.
      return (
        access.isOwner || access.share === 'view' || access.share === 'download'
      );
    case 'read_metadata':
      return access.isOwner || access.isAdmin || access.share !== null;
  }
}

export function hasAnyRelationship(access: Access): boolean {
  return access.isOwner || access.isAdmin || access.share !== null;
}
