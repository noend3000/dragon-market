import type { OrderStatus } from '../types';

export const rupiah = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID');
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** For date-only values such as 2026-12-31, which must not shift with the time zone. */
export const dateOnly = (value: string) => {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export const ORDER_STATUS: Record<OrderStatus, string> = {
  pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', awaiting_payment: 'Awaiting payment', paid: 'Paid (seller confirmed)',
  preparing: 'Preparing', ready_for_pickup: 'Ready for pickup', out_for_delivery: 'Out for delivery', completed: 'Completed', cancelled: 'Cancelled',
};
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DIETARY: Record<string, string> = {
  vegetarian: 'Vegetarian', vegan: 'Vegan', halal: 'Halal', gluten_free: 'Gluten-free', dairy_free: 'Dairy-free', nut_free: 'Nut-free', low_sugar: 'Low sugar',
};
