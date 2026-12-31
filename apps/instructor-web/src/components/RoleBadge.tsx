export function RoleBadge({ role }: { role: string }) {
  return role ? <span className="roleBadge">{role}</span> : null;
}
