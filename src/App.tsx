import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AuthCallback, LoginPage } from './features/auth/pages';
import { RequireAuth } from './features/auth/RequireAuth';
import { AccountPage } from './features/buyer/AccountPage';
import { NotificationsPage } from './features/buyer/NotificationsPage';
import { CartPage } from './features/cart/CartPage';
import { MarketPage } from './features/marketplace/MarketPage';
import { StorePage } from './features/marketplace/StorePage';
import { ConversationPage, MessagesPage } from './features/messaging/pages';
import { BuyerOrdersPage } from './features/orders/BuyerOrdersPage';
import { ProductPage } from './features/products/ProductPage';
import { MainLayout } from './layouts/MainLayout';
import { HelpPage } from './pages/HelpPage';
import { HomePage } from './pages/HomePage';
import { NotFound } from './pages/NotFound';

const SellerArea = lazy(() => import('./features/seller/SellerArea'));
const AdminArea = lazy(() => import('./features/admin/AdminArea'));

export function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="market" element={<MarketPage key="all" />} />
        <Route path="food" element={<MarketPage key="food" food />} />
        <Route path="product/:id" element={<ProductPage />} />
        <Route path="store/:slug" element={<StorePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="auth/callback" element={<AuthCallback />} />
        <Route path="help/:topic" element={<HelpPage />} />
        <Route path="cart" element={<RequireAuth><CartPage /></RequireAuth>} />
        <Route path="orders" element={<RequireAuth><BuyerOrdersPage /></RequireAuth>} />
        <Route path="messages" element={<RequireAuth><MessagesPage /></RequireAuth>} />
        <Route path="messages/:id" element={<RequireAuth><ConversationPage /></RequireAuth>} />
        <Route path="notifications" element={<RequireAuth><NotificationsPage /></RequireAuth>} />
        <Route path="account" element={<RequireAuth><AccountPage /></RequireAuth>} />
        <Route path="seller/*" element={<RequireAuth><SellerArea /></RequireAuth>} />
        <Route path="admin/*" element={<RequireAuth admin={['moderator', 'catalog', 'support']}><AdminArea /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
