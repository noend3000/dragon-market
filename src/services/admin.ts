import { supabase } from '../integrations/supabase/client';
import type { AdminOverviewData, AdminUser, Category, Order, ProductCardData, Report, Settings } from '../types';
import { must, rpc } from './api';

export const overview = () => rpc<AdminOverviewData>('admin_overview');
export const users = (q: string, offset = 0) => rpc<AdminUser[]>('admin_list_users', { p_query: q, p_offset: offset });
export const setSuspended = (id: string, on: boolean, reason: string) => rpc('admin_set_suspended', { p_user: id, p_suspended: on, p_reason: reason });
export const products = (q: string, offset = 0) => rpc<ProductCardData[]>('admin_list_products', { p_query: q, p_offset: offset });
export const setRemoved = (id: string, on: boolean, reason: string) => rpc('admin_set_product_removed', { p_product: id, p_removed: on, p_reason: reason });
export const setFeatured = (id: string, on: boolean) => rpc('admin_set_featured', { p_product: id, p_featured: on });
export const reports = (status: string) => rpc<Report[]>('admin_list_reports', { p_status: status });
export const closeReport = (id: string, status: 'resolved' | 'dismissed') => rpc('admin_close_report', { p_report: id, p_status: status });
export const setReviewHidden = (id: string, on: boolean) => rpc('admin_set_review_hidden', { p_review: id, p_hidden: on });
export const orders = (offset = 0) => rpc<Order[]>('admin_list_orders', { p_offset: offset });
export const addCategory = (c: Omit<Category, 'is_active'>) => must(supabase.from('categories').insert(c));
export const updateCategory = (id: string, patch: Partial<Category>) => must(supabase.from('categories').update(patch).eq('id', id));
export const updateSettings = (patch: Partial<Settings>) => must(supabase.from('platform_settings').update(patch).eq('id', true));
