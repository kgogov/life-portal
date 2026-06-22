export interface NavItem {
  to: string;
  label: string;
  icon: string; // emoji placeholder; replace later
}

export const navItems: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: '🏠' },
  { to: '/tasks', label: 'Tasks', icon: '✅' },
  { to: '/notes', label: 'Notes', icon: '📝' },
  { to: '/reminders', label: 'Reminders', icon: '🔁' },
];
