import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Empty, Load, Page } from '../../components/ui';
import { useNotifications } from '../../hooks/queries';
import { markNotificationsRead } from '../../services/messaging';
import { dateTime } from '../../utils/format';

export function NotificationsPage() {
  const notices = useNotifications();
  const client = useQueryClient();
  const fresh = useRef(new Set<string>()); // keep the "New" label while this page is open
  const unread = notices.data?.filter((n) => !n.read_at).map((n) => n.id) ?? [];
  unread.forEach((id) => fresh.current.add(id));
  const key = unread.join();
  useEffect(() => { if (key) markNotificationsRead(key.split(',')).then(() => client.invalidateQueries({ queryKey: ['notifications'] }), console.error); }, [key, client]);
  return (
    <Page title="Notifications"><Load query={notices}>{(list) => list.length ? <div className="grid gap-2">{list.map((n) => (
      <Link key={n.id} to={n.link || '#'} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line p-4 hover:border-gold">
        <span className="min-w-0"><b>{n.title}</b>{fresh.current.has(n.id) && <span className="tag ml-2 bg-gold-light">New</span>}<span className="block break-words">{n.body}</span></span><span className="text-sm text-slate">{dateTime(n.created_at)}</span>
      </Link>))}</div> : <Empty title="Nothing new">Order updates, messages and reviews show up here.</Empty>}</Load></Page>
  );
}
