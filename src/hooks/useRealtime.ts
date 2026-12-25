import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../integrations/supabase/client';

/** Live updates. Row Level Security decides which rows reach this person. */
export function useRealtime(userId: string | null) {
  const client = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const refresh = (...keys: string[]) => keys.forEach((k) => void client.invalidateQueries({ queryKey: [k] }));
    const channel = supabase.channel(`live-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, () => refresh('notifications'))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => refresh('messages', 'conversations'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => refresh('orders', 'store-stats'))
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, client]);
}
