import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../features/auth/AuthProvider';
import { getCart, myFavorites } from '../services/buying';
import { listNotifications, myConversations } from '../services/messaging';
import { getSettings, listCategories } from '../services/products';

export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: listCategories, staleTime: 5 * 60_000 });
export const useSettings = () => useQuery({ queryKey: ['settings'], queryFn: getSettings, staleTime: 60_000 });

/** Queries for signed-in people. They stay idle for visitors. */
export function useCart() { const { userId } = useAuth(); return useQuery({ queryKey: ['cart', userId], queryFn: getCart, enabled: !!userId }); }
export function useFavorites() { const { userId } = useAuth(); return useQuery({ queryKey: ['favorites', userId], queryFn: myFavorites, enabled: !!userId }); }
export function useConversations() {
  const { userId } = useAuth();
  return useQuery({ queryKey: ['conversations', userId], queryFn: myConversations, enabled: !!userId, refetchInterval: 60_000 });
}
export function useNotifications() {
  const { userId } = useAuth();
  return useQuery({ queryKey: ['notifications', userId], queryFn: listNotifications, enabled: !!userId, refetchInterval: 60_000 });
}
