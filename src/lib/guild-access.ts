export function canManageGuild(ownerId: string, userId: string, roleIds: string[], roles: { id: string; permissions: string }[]) {
  if (ownerId === userId) return true;
  const permissions = roles.filter((role) => roleIds.includes(role.id)).reduce((value, role) => value | BigInt(role.permissions), 0n);
  return (permissions & (0x20n | 0x8n)) !== 0n;
}