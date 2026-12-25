import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, CirclePlus, House, MessageCircle, Search, ShoppingCart, Store, User } from 'lucide-react';
import { ErrorBoundary, Loading } from '../components/ui';
import { useAuth } from '../features/auth/AuthProvider';
import { useCart, useConversations, useNotifications, useSettings } from '../hooks/queries';
import { useRealtime } from '../hooks/useRealtime';

const Count = ({ n }: { n: number }) => n > 0 ? <b className="absolute right-0 top-0 min-w-[20px] rounded-full bg-gold-light px-1 text-center text-[13px] leading-5 text-navy">{n > 99 ? '99+' : n}</b> : null;
const icon = 'relative grid h-11 w-11 flex-none place-items-center rounded-xl text-white hover:bg-white/10';
const tab = ({ isActive }: { isActive: boolean }) => `relative grid justify-items-center gap-0.5 py-2 text-[13px] ${isActive ? 'font-bold text-navy' : 'text-slate'}`;

export function MainLayout() {
  const { userId, account, ready } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [query, setQuery] = useState('');
  const cart = useCart(), chats = useConversations(), notices = useNotifications(), settings = useSettings();
  useRealtime(userId);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { setQuery(params.get('q') ?? ''); }, [params]);

  const inCart = cart.data?.reduce((t, i) => t + i.quantity, 0) ?? 0;
  const unread = chats.data?.reduce((t, c) => t + c.unread, 0) ?? 0;
  const news = notices.data?.filter((n) => !n.read_at).length ?? 0;
  const links: [string, string][] = [['/', 'Home'], ['/market', 'Marketplace'], ['/#categories', 'Categories'], ['/food', 'Food & Drinks'], ['/seller/new', 'Sell'], ['/seller', 'My Store'], ['/orders', 'My Orders']];
  if (account?.admin_roles.length) links.push(['/admin', 'Admin']);
  const notice = account?.suspended ? 'Your account is suspended. You can browse, but you can’t buy, sell or chat.' : settings.data?.orders_paused ? settings.data.announcement || 'New orders are paused right now.' : settings.data?.announcement;

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#content" className="sr-only focus:not-sr-only focus:p-3">Skip to content</a>
      <header className="sticky top-0 z-30 bg-navy text-white">
        <div className="wrap flex items-center gap-2 py-2.5 sm:gap-4">
          <Link to="/" className="flex flex-none items-center gap-2.5 font-display text-xl font-extrabold" aria-label="Dragon Market home">
            <img src="/icons/logo.svg" alt="" className="h-11 w-11" /><span className="hidden md:inline">Dragon Market</span>
          </Link>
          <form role="search" className="flex min-w-0 flex-1 overflow-hidden rounded-xl bg-white text-navy" onSubmit={(e) => { e.preventDefault(); navigate(`${pathname === '/food' ? '/food' : '/market'}?q=${encodeURIComponent(query.trim())}`); }}>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search products and stores" maxLength={100} className="min-h-[44px] min-w-0 flex-1 bg-transparent px-3.5 text-base -outline-offset-4" />
            <button aria-label="Search" className="grid w-12 flex-none place-items-center bg-gold-light"><Search className="h-5 w-5" /></button>
          </form>
          {userId ? <>
            <Link to="/notifications" className={icon} aria-label={`Notifications, ${news} new`}><Bell className="h-5 w-5" /><Count n={news} /></Link>
            <Link to="/messages" className={`${icon} max-md:hidden`} aria-label={`Messages, ${unread} unread`}><MessageCircle className="h-5 w-5" /><Count n={unread} /></Link>
            <Link to="/cart" className={`${icon} max-md:hidden`} aria-label={`Shopping cart, ${inCart} items`}><ShoppingCart className="h-5 w-5" /><Count n={inCart} /></Link>
            <Link to="/account" className={icon} aria-label="My account"><User className="h-5 w-5" /></Link>
          </> : ready && <Link to="/login" className="btn btn-gold flex-none px-3"><span className="sm:hidden">Sign in</span><span className="hidden sm:inline">Sign in / Register</span></Link>}
        </div>
        <nav aria-label="Main" className="wrap hidden gap-1 md:flex">
          {links.map(([to, label]) => to.includes('#')
            ? <Link key={to} to={to} className="border-b-[3px] border-transparent px-3 pb-2.5 pt-2 font-medium text-sky-soft hover:text-white">{label}</Link>
            : <NavLink key={to} to={to} end={to === '/' || to === '/seller'} className={({ isActive }) => `border-b-[3px] px-3 pb-2.5 pt-2 font-medium hover:text-white ${isActive ? 'border-gold-light text-white' : 'border-transparent text-sky-soft'}`}>{label}</NavLink>)}
        </nav>
      </header>
      {notice && <p role="status" className="bg-gold-light py-2.5"><span className="wrap block">{notice}</span></p>}
      <main id="content" className="flex-1"><ErrorBoundary key={pathname}><Suspense fallback={<div className="wrap py-10"><Loading /></div>}><Outlet /></Suspense></ErrorBoundary></main>
      <footer className="bg-navy pb-24 pt-10 text-sky-soft md:pb-10">
        <div className="wrap grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1"><h3 className="text-white">Dragon Market</h3><p>Create. Sell. Connect. Grow.</p></div>
          {([['Shop', [['/market', 'Marketplace'], ['/food', 'Food & Drinks'], ['/orders', 'My orders']]], ['Sell', [['/seller/new', 'List a product'], ['/seller', 'My store']]],
            ['Help and policies', [['/help/payments', 'Payments'], ['/help/food-safety', 'Food safety'], ['/help/rules', 'Prohibited items'], ['/help/privacy', 'Privacy']]]] as [string, [string, string][]][]).map(([title, items]) => (
            <div key={title}><h3 className="text-white">{title}</h3>{items.map(([to, label]) => <Link key={to} to={to} className="block py-1.5 underline-offset-4 hover:underline">{label}</Link>)}</div>
          ))}
        </div>
      </footer>
      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <NavLink to="/" end className={tab}><House className="h-5 w-5" />Home</NavLink>
        <NavLink to="/market" className={tab}><Store className="h-5 w-5" />Market</NavLink>
        <NavLink to="/seller" className={tab}><CirclePlus className="h-5 w-5" />Sell</NavLink>
        <NavLink to="/messages" className={tab}><span className="relative px-3"><MessageCircle className="h-5 w-5" /><Count n={unread} /></span>Chat</NavLink>
        <NavLink to="/cart" className={tab}><span className="relative px-3"><ShoppingCart className="h-5 w-5" /><Count n={inCart} /></span>Cart</NavLink>
      </nav>
    </div>
  );
}
