import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useAction } from '../../components/feedback';
import { Avatar, Empty, Load, Page } from '../../components/ui';
import { useConversations } from '../../hooks/queries';
import { listMessages, markConversationRead, otherParticipant, publicProfile, sendMessage, setBlocked } from '../../services/messaging';
import { dateTime } from '../../utils/format';
import { useAuth } from '../auth/AuthProvider';
import { useReport } from '../reviews/useReport';
import type { Topic } from './useContact';

export function MessagesPage() {
  const chats = useConversations();
  return (
    <Page title="Messages"><Load query={chats}>{(list) => list.length ? <div className="grid gap-3">{list.map((c) => (
      <Link key={c.id} to={`/messages/${c.id}`} className="flex items-center gap-3 rounded-2xl border border-line p-3 hover:border-gold">
        <Avatar name={c.other.name} path={c.other.avatar_path} />
        <span className="min-w-0 flex-1"><b>{c.other.name}</b>{c.other.store_name && <span className="text-slate"> ({c.other.store_name})</span>}<span className="block truncate text-sm text-slate">{c.last_body}</span></span>
        {c.unread > 0 && <span className="tag bg-gold-light">{c.unread} new</span>}
      </Link>))}</div> : <Empty title="No conversations yet" action={<Link className="btn btn-primary" to="/market">Browse the market</Link>}>Open a listing and press “Contact seller” to start one.</Empty>}</Load></Page>
  );
}

export function ConversationPage() {
  const { id = '' } = useParams();
  const { userId } = useAuth();
  const client = useQueryClient();
  const [topic, setTopic] = useState<Topic | null>(useLocation().state as Topic | null);
  const [text, setText] = useState('');
  const [limit, setLimit] = useState(100);
  const { run, busy } = useAction();
  const report = useReport();
  const end = useRef<HTMLDivElement>(null);
  const chats = useConversations();
  const messages = useQuery({ queryKey: ['messages', id, limit], queryFn: () => listMessages(id, limit), refetchInterval: 20_000, placeholderData: keepPreviousData });
  const other = useQuery({ queryKey: ['participant', id, userId], queryFn: async () => { const p = await otherParticipant(id, userId!); return p ? publicProfile(p.user_id) : null; } });
  const last = messages.data?.at(-1);
  const blocked = chats.data?.find((c) => c.id === id)?.blocked ?? false;

  useEffect(() => {
    const box = end.current;
    if (box) box.scrollTop = box.scrollHeight;
    if (last && last.sender_id !== userId) void markConversationRead(id).then(() => { void client.invalidateQueries({ queryKey: ['conversations'] }); void client.invalidateQueries({ queryKey: ['notifications'] }); }, console.error);
  }, [last?.id, last?.sender_id, id, userId, client]); // eslint-disable-line react-hooks/exhaustive-deps

  if (other.isSuccess && !other.data) return <Page title="Messages"><Empty title="That conversation isn’t available" action={<Link className="btn btn-primary" to="/messages">All messages</Link>} /></Page>;
  const send = async () => {
    const sent = await run(() => sendMessage(id, text, topic?.product ?? null, topic?.order ?? null), { refresh: ['messages', 'conversations'] });
    if (sent) { setText(''); setTopic(null); }
  };
  return (
    <Page title={other.data?.full_name || 'Conversation'} aside={<Link className="btn" to="/messages">All messages</Link>}>
      <div className="panel grid gap-3">
        <p className="text-sm text-slate">Keep payment talk here so both of you have a record. Never send passwords, PINs, one-time codes or ID numbers.</p>
        <Load query={messages}>{(list) => (
          <div ref={end} role="log" aria-label="Messages" className="flex h-[48vh] flex-col gap-2 overflow-y-auto">
            {list.length >= limit && limit < 200 && <button className="btn btn-text self-center" onClick={() => setLimit(200)}>Show older messages</button>}
            {!list.length && <p className="text-slate">Say hello.</p>}
            {list.map((m) => { const mine = m.sender_id === userId; return (
              <div key={m.id} className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 ${mine ? 'self-end bg-navy text-white' : 'self-start bg-sky-soft'}`}>
                {m.product_id && <Link className="block text-sm underline" to={`/product/${m.product_id}`}>About a product</Link>}
                {m.order_id && <span className="block text-sm">About an order</span>}
                {m.body}
                <span className="mt-0.5 flex items-center justify-between gap-3 text-[13px] opacity-80">{dateTime(m.created_at)}{!mine && <button className="underline" onClick={() => report('message', m.id)}>Report</button>}</span>
              </div>); })}
          </div>)}</Load>
        {topic && <span className="tag flex items-center gap-1 justify-self-start">About {topic.label}<button aria-label="Remove topic" className="p-1" onClick={() => setTopic(null)}><X className="h-4 w-4" /></button></span>}
        {blocked ? <p>You blocked this person. Unblock to write to them.</p> : (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}><input className="input" aria-label="Message" placeholder="Write a message" maxLength={2000} autoComplete="off" required value={text} onChange={(e) => setText(e.target.value)} /><button className="btn btn-primary" disabled={busy || !text.trim()}>Send</button></form>)}
      </div>
      {other.data && <div className="flex gap-2">
        <button className="btn btn-text" onClick={() => report('user', other.data!.id)}>Report person</button>
        <button className="btn btn-text" disabled={busy} onClick={() => run(() => setBlocked(userId!, other.data!.id, !blocked), { ok: blocked ? 'Unblocked' : 'Blocked. They can’t message you or order from you.', refresh: ['conversations'] })}>{blocked ? 'Unblock' : 'Block'}</button></div>}
    </Page>
  );
}
