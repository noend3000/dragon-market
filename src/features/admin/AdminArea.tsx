import { NavLink, Route, Routes } from 'react-router-dom';
import type { AdminRole } from '../../types';
import { useAuth } from '../auth/AuthProvider';
import { RequireAuth } from '../auth/RequireAuth';
import { AdminCategories, AdminSettings } from './CatalogPages';
import { AdminOrders, AdminOverview, AdminProducts, AdminReports, AdminUsers } from './ModerationPages';

const TABS: [string, string, AdminRole[], () => React.JSX.Element][] = [
  ['', 'Overview', ['moderator', 'catalog', 'support'], AdminOverview], ['reports', 'Reports', ['moderator'], AdminReports], ['users', 'Users', ['moderator', 'support'], AdminUsers],
  ['products', 'Listings', ['moderator', 'catalog'], AdminProducts], ['orders', 'Orders', ['support'], AdminOrders], ['categories', 'Categories', ['catalog'], AdminCategories], ['settings', 'Settings', [], AdminSettings],
];
export default function AdminArea() {
  const mine = useAuth().account!.admin_roles;
  return (
    <div className="wrap grid gap-6 py-8"><title>Admin | Dragon Market</title><h1>Admin</h1>
      <nav aria-label="Admin" className="flex gap-1.5 overflow-x-auto p-1">{TABS.filter(([, , roles]) => mine.some((r) => r === 'super_admin' || roles.includes(r))).map(([to, label]) => <NavLink key={to} end to={to ? `/admin/${to}` : '/admin'} className={({ isActive }) => `flex-none rounded-xl px-3.5 py-2.5 font-semibold ${isActive ? 'bg-navy text-white' : 'hover:bg-sky-soft'}`}>{label}</NavLink>)}</nav>
      <Routes>{TABS.map(([path, , roles, View]) => <Route key={path} index={!path} path={path || undefined} element={<RequireAuth admin={roles}><View /></RequireAuth>} />)}</Routes>
    </div>
  );
}
