import { NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { NotFound } from '../../pages/NotFound';
import { ReviewList } from '../reviews/ReviewList';
import { ProductForm } from './ProductForm';
import { SellerOrders } from './SellerOrders';
import { SellerOverview, SellerProducts, SellerStats } from './SellerPages';
import { StoreSettings } from './StoreSettings';

const TABS = [['', 'Overview'], ['products', 'My products'], ['new', 'Add product'], ['orders', 'Orders'], ['stats', 'Sales'], ['reviews', 'Reviews'], ['settings', 'Store settings']];
export default function SellerArea() {
  const store = useAuth().account!.store;
  return (
    <div className="wrap grid gap-6 py-8">
      <title>My store | Dragon Market</title>
      <h1 className="break-words">{store.name}</h1>
      <nav aria-label="Store" className="flex gap-1.5 overflow-x-auto p-1">{TABS.map(([to, label]) => <NavLink key={to} end to={`/seller/${to}`.replace(/\/$/, '')} className={({ isActive }) => `flex-none rounded-xl px-3.5 py-2.5 font-semibold ${isActive ? 'bg-navy text-white' : 'hover:bg-sky-soft'}`}>{label}</NavLink>)}</nav>
      <Routes>
        <Route index element={<SellerOverview />} />
        <Route path="products" element={<SellerProducts />} />
        <Route path="new" element={<ProductForm key="new" />} />
        <Route path="edit/:id" element={<ProductForm key="edit" />} />
        <Route path="orders" element={<SellerOrders />} />
        <Route path="stats" element={<SellerStats />} />
        <Route path="reviews" element={<ReviewList store={store.id} />} />
        <Route path="settings" element={<StoreSettings />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}
