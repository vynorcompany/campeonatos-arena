/** Platform governance is restricted to the central administration, never arena owners or collaborators. */
export function canManageAccountGovernance(auth: { arenaRole: string | null; systemRole: string }) {
  return auth.systemRole === "SUPER_ADMIN" || auth.systemRole === "ADMIN";
}
