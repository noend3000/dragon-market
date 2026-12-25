import { supabase } from '../integrations/supabase/client';
import type { AppNotification, Conversation, Message } from '../types';
import { must, rpc } from './api';

export const myConversations = () => rpc<Conversation[]>('my_conversations');
export const openConversation = (userId: string) => rpc<string>('open_conversation', { p_user: userId });
export const sendMessage = (conversation: string, body: string, product: string | null, order: string | null) =>
  rpc('send_message', { p_conversation: conversation, p_body: body, p_product: product, p_order: order });
export const markConversationRead = (id: string) => rpc('mark_conversation_read', { p_conversation: id });
export const listMessages = async (conversation: string, limit: number) =>
  (await must<Message[]>(supabase.from('messages').select('*').eq('conversation_id', conversation).order('created_at', { ascending: false }).limit(limit))).reverse();
export const otherParticipant = async (conversation: string, me: string) =>
  must<{ user_id: string } | null>(supabase.from('conversation_participants').select('user_id').eq('conversation_id', conversation).neq('user_id', me).maybeSingle());
export const publicProfile = (id: string) =>
  must<{ id: string; full_name: string } | null>(supabase.from('profiles').select('id,full_name').eq('id', id).maybeSingle());
export const setBlocked = (me: string, id: string, on: boolean) =>
  must(on ? supabase.from('blocks').insert({ blocker_id: me, blocked_id: id }) : supabase.from('blocks').delete().eq('blocker_id', me).eq('blocked_id', id));

export const listNotifications = () => must<AppNotification[]>(supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(60));
export const markNotificationsRead = (ids: string[]) =>
  must(supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids));
