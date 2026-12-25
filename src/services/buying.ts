import { supabase } from '../integrations/supabase/client';
import type { CartItem, Method, Order, ProductCardData, ReportTarget, StoreStats } from '../types';
import { must, rpc } from './api';

export const getCart = () => rpc<CartItem[]>('get_cart');
export const setCartQuantity = (productId: string, quantity: number) => rpc('set_cart_quantity', { p_product: productId, p_quantity: quantity });
export interface CheckoutGroup { store_id: string; method: Method; preferred_time: string; note: string }
export const checkout = (checkoutId: string, groups: CheckoutGroup[], expectedTotal: number) =>
  rpc<string[]>('checkout', { p_checkout_id: checkoutId, p_groups: groups, p_expected_total: expectedTotal });

export const myFavorites = () => rpc<ProductCardData[]>('my_favorites');
export const setFavorite = (userId: string, productId: string, on: boolean) =>
  must(on
    ? supabase.from('favorites').insert({ user_id: userId, product_id: productId })
    : supabase.from('favorites').delete().eq('user_id', userId).eq('product_id', productId));

export const myOrders = (as: 'buyer' | 'seller', limit: number) => rpc<Order[]>('my_orders', { p_as: as, p_limit: limit });
export const orderAction = (id: string, action: string, text = '') => rpc('order_action', { p_order: id, p_action: action, p_text: text });
export const storeStats = () => rpc<StoreStats>('store_stats');
export const submitReview = (orderId: string, rating: number, body: string, products: { product_id: string; rating: number; body: string }[]) =>
  rpc('submit_review', { p_order: orderId, p_rating: rating, p_body: body, p_products: products });
export const submitReport = (type: ReportTarget, id: string, reason: string, foodSafety = false) =>
  rpc('submit_report', { p_type: type, p_target: id, p_reason: reason, p_food_safety: foodSafety });
