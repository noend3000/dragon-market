import { supabase } from '../integrations/supabase/client';
import type { Category, ProductCardData, ProductDetail, ProductStatus, Review, Settings, Store } from '../types';
import { must, rpc } from './api';

export interface SearchFilters {
  query?: string; category?: string; food?: boolean; min?: number; max?: number; condition?: string; dietary?: string;
  available?: boolean; featured?: boolean; store?: string; exclude?: string; sort?: string; limit?: number; offset?: number;
}
export const searchProducts = (f: SearchFilters) =>
  rpc<{ total: number; items: ProductCardData[] }>('search_products', {
    p_query: f.query ?? '', p_category: f.category || null, p_food: f.food ?? null, p_min: f.min ?? null, p_max: f.max ?? null,
    p_condition: f.condition || null, p_dietary: f.dietary || null, p_available: f.available ?? true, p_featured: f.featured ?? false,
    p_store: f.store ?? null, p_exclude: f.exclude ?? null, p_sort: f.sort ?? 'newest', p_limit: f.limit ?? 24, p_offset: f.offset ?? 0,
  });
export const getProduct = (id: string) => rpc<ProductDetail | null>('get_product', { p_id: id });
export const myProducts = () => rpc<ProductCardData[]>('my_products');
export const saveProduct = (id: string | null, product: object, food: object | null, images: string[], confirmed: boolean) =>
  rpc<string>('save_product', { p_id: id, p_product: product, p_food: food, p_images: images, p_confirmed: confirmed });
export const setProductStatus = (id: string, status: ProductStatus) => rpc('set_product_status', { p_id: id, p_status: status });
export const deleteProduct = (id: string) => must(supabase.from('products').delete().eq('id', id));

export const listCategories = () => must<Category[]>(supabase.from('categories').select('*').order('sort_order'));
export const getSettings = () => must<Settings>(supabase.from('platform_settings').select('announcement,orders_paused').single());

export const getStore = (slug: string) => must<Store | null>(supabase.from('stores').select('*').eq('slug', slug).maybeSingle());
export const popularStores = () =>
  must<Store[]>(supabase.from('stores').select('*').gt('completed_orders', 0).eq('is_open', true).order('completed_orders', { ascending: false }).limit(6));
export const updateStore = (id: string, patch: Partial<Pick<Store, 'name' | 'description' | 'city' | 'image_path' | 'is_open'>>) =>
  must(supabase.from('stores').update(patch).eq('id', id));

export const listReviews = (by: { store?: string; product?: string }) =>
  rpc<Review[]>('list_reviews', { p_store: by.store ?? null, p_product: by.product ?? null, p_limit: 50 });
