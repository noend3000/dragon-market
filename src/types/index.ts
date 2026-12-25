export type Condition = 'new' | 'used';
export type ProductStatus = 'active' | 'paused' | 'sold';
export type Method = 'pickup' | 'delivery';
export type OrderStatus =
  | 'pending' | 'accepted' | 'rejected' | 'awaiting_payment' | 'paid' | 'preparing'
  | 'ready_for_pickup' | 'out_for_delivery' | 'completed' | 'cancelled';
export type AdminRole = 'super_admin' | 'moderator' | 'catalog' | 'support';
export type ReportTarget = 'product' | 'user' | 'review' | 'message';

export interface Store {
  id: string; owner_id: string; slug: string; name: string; description: string; image_path: string | null; city: string;
  is_open: boolean; rating_avg: number; rating_count: number; completed_orders: number; created_at: string;
}
export interface Account {
  id: string; full_name: string; username: string; avatar_path: string | null; city: string; created_at: string;
  email: string; verified: boolean; suspended: boolean; store: Store; admin_roles: AdminRole[];
}
export interface Category { id: string; name: string; icon: string; is_food: boolean; sort_order: number; is_active: boolean }

export interface ProductCardData {
  id: string; name: string; price: number; condition: Condition; stock: number; min_order: number; status: ProductStatus;
  is_food: boolean; category_id: string; location: string; allows_pickup: boolean; allows_delivery: boolean; is_featured: boolean;
  removed_at: string | null; removed_reason: string | null; expired: boolean; live: boolean; created_at: string; image: string | null;
  preparation_time: string | null; preorder_date: string | null;
  store: { id: string; name: string; slug: string; owner_id: string };
}
export interface FoodDetails {
  ingredients: string; allergens: string; dietary: string[]; storage_instructions: string; made_on: string | null; best_before: string | null;
  preparation_time: string; portion_size: string; servings: number | null; made_to_order: boolean; preorder_date: string | null;
  order_cutoff: string | null; available_days: number[]; pirt_number: string; bpom_number: string; halal_number: string;
}
export interface ProductDetail extends ProductCardData {
  description: string; fulfilment_note: string; food: FoodDetails | null; images: string[];
  seller: Pick<Store, 'rating_avg' | 'rating_count' | 'completed_orders' | 'image_path'>;
}
export interface CartItem { product_id: string; quantity: number; product: ProductCardData | null }

export interface Order {
  id: string; order_no: number; buyer_id: string; store_id: string; status: OrderStatus; method: Method; preferred_time: string; buyer_note: string;
  total: number; payment_instructions: string; payment_reference: string; close_reason: string;
  buyer_paid_at: string | null; seller_paid_at: string | null; buyer_completed_at: string | null; seller_completed_at: string | null; created_at: string;
  items: { id: string; product_id: string | null; name: string; unit_price: number; quantity: number; image_path: string | null }[];
  events: { status: OrderStatus; at: string }[];
  buyer: { id: string; name: string; city: string } | null;
  store: { id: string; name: string; slug: string; owner_id: string } | null;
  reviewed: boolean;
}
export interface Conversation {
  id: string; last_message_at: string; last_body: string | null; unread: number; blocked: boolean;
  other: { id: string; name: string; avatar_path: string | null; store_name: string | null; store_slug: string | null };
}
export interface Message { id: string; conversation_id: string; sender_id: string; body: string; product_id: string | null; order_id: string | null; created_at: string }
export interface AppNotification { id: string; type: string; title: string; body: string; link: string; read_at: string | null; created_at: string }
export interface Review { id: string; rating: number; body: string; created_at: string; buyer_name: string }
export interface StoreStats {
  pending: number; completed: number; on_sale: number; paid_orders: number; revenue: number; top: { name: string; quantity: number; revenue: number }[];
}
export interface Settings { announcement: string; orders_paused: boolean }
export interface Report {
  id: string; target_type: ReportTarget; target_id: string; reason: string; is_food_safety: boolean; created_at: string; reporter: string | null;
  target: { label: string; link?: string; user_id?: string; closed?: boolean } | null;
}
export interface AdminUser {
  id: string; full_name: string; username: string; email: string; city: string; created_at: string; suspended_at: string | null; store_name: string; store_slug: string; completed_orders: number;
}
export interface AdminOverviewData { users: number; products: number; orders: number; orders_week: number; open_reports: number; food_reports: number }
