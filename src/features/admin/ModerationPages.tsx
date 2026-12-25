import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAction, useFeedback } from '../../components/feedback';
import { Load } from '../../components/ui';
import * as admin from '../../services/admin';
import type { Report } from '../../types';
import { dateTime, rupiah } from '../../utils/format';
import { useAuth } from '../auth/AuthProvider';
import { OrderCard } from '../orders/OrderCard';
import { Stat } from '../seller/SellerPages';

const row = 'flex flex-wrap items-center justify-between gap-3 border-b border-line py-3';
const useCan = () => { const { account } = useAuth(); return (role: string) => account!.admin_roles.some((r) => r === 'super_admin' || r === role); };

function SearchBox({ label, onSearch }: { label: string; onSearch: (q: string) => void }) {
  return <form role="search" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onSearch(String(new FormData(e.currentTarget).get('q'))); }}><input name="q" type="search" className="input" aria-label={label} placeholder={label} /><button className="btn btn-primary">Search</button></form>;
}
const Pager = ({ page, full, go }: { page: number; full: boolean; go: (n: number) => void }) => page > 0 || full ? <div className="flex gap-2"><button className="btn" disabled={!page} onClick={() => go(page - 1)}>Newer</button><button className="btn" disabled={!full} onClick={() => go(page + 1)}>Older</button></div> : null;

export function AdminOverview() {
  const query = useQuery({ queryKey: ['admin', 'overview'], queryFn: admin.overview });
  return <Load query={query}>{(o) => <div className="grid grid-cols-2 gap-3 lg:grid-cols-3"><Stat value={o.open_reports} label="open reports" /><Stat value={o.food_reports} label="food safety reports" /><Stat value={o.users} label="people" /><Stat value={o.products} label="listings" /><Stat value={o.orders} label="orders" /><Stat value={o.orders_week} label="orders in the last 7 days" /></div>}</Load>;
}

export function AdminReports() {
  const [status, setStatus] = useState('open');
  const query = useQuery({ queryKey: ['admin', 'reports', status], queryFn: () => admin.reports(status) });
  const { run, busy } = useAction();
  const { ask } = useFeedback();
  const refresh = ['admin', 'products', 'reviews'];
  const remove = async (r: Report) => { const on = !r.target?.closed; if (!on) return run(() => admin.setRemoved(r.target_id, false, ''), { ok: 'Listing restored', refresh }); const a = await ask({ title: 'Remove this listing?', body: 'The seller is told, with your reason.', confirm: 'Remove listing', fields: [{ name: 'why', label: 'Reason', required: true, max: 300 }] }); if (a) await run(() => admin.setRemoved(r.target_id, true, a.why), { ok: 'Listing removed', refresh }); };
  const suspend = async (id: string) => { const a = await ask({ title: 'Suspend this person?', body: 'Their store and listings disappear, and they can’t buy, sell or chat.', confirm: 'Suspend', fields: [{ name: 'why', label: 'Reason', required: true, max: 300 }] }); if (a) await run(() => admin.setSuspended(id, true, a.why), { ok: 'Account suspended', refresh }); };
  return (
    <div className="grid gap-4"><select aria-label="Report status" className="input !w-auto justify-self-start" value={status} onChange={(e) => setStatus(e.target.value)}><option value="open">Open</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></select>
      <Load query={query}>{(list) => list.length ? <>{list.map((r) => (
        <article key={r.id} className="panel grid gap-2">
          <div className="flex flex-wrap gap-2"><span className="tag">{r.target_type}</span>{r.is_food_safety && <span className="tag bg-gold-light">Food safety</span>}</div>
          <p className="break-words font-bold">{r.target?.link ? <Link className="underline" to={r.target.link}>{r.target.label}</Link> : r.target?.label ?? 'Already deleted'}</p>
          <p className="break-words">{r.reason}</p><p className="text-sm text-slate">From {r.reporter ?? 'a deleted account'}, {dateTime(r.created_at)}</p>
          <div className="flex flex-wrap gap-2">
            {r.target && r.target_type === 'product' && <button className="btn" disabled={busy} onClick={() => remove(r)}>{r.target.closed ? 'Restore listing' : 'Remove listing'}</button>}
            {r.target && r.target_type === 'review' && <button className="btn" disabled={busy} onClick={() => run(() => admin.setReviewHidden(r.target_id, !r.target!.closed), { ok: 'Saved', refresh })}>{r.target.closed ? 'Show review' : 'Hide review'}</button>}
            {r.target?.user_id && !(r.target_type === 'user' && r.target.closed) && <button className="btn" disabled={busy} onClick={() => suspend(r.target!.user_id!)}>Suspend person</button>}
            {status === 'open' && <><button className="btn btn-primary" disabled={busy} onClick={() => run(() => admin.closeReport(r.id, 'resolved'), { ok: 'Report resolved', refresh })}>Resolve</button><button className="btn" disabled={busy} onClick={() => run(() => admin.closeReport(r.id, 'dismissed'), { ok: 'Report dismissed', refresh })}>Dismiss</button></>}
          </div>
        </article>))}</> : <p className="text-slate">Nothing here.</p>}</Load></div>
  );
}

export function AdminUsers() {
  const [q, setQ] = useState(''), [page, setPage] = useState(0);
  const query = useQuery({ queryKey: ['admin', 'users', q, page], queryFn: () => admin.users(q, page * 50) });
  const { run, busy } = useAction();
  const { ask } = useFeedback();
  const can = useCan();
  const toggle = async (id: string, on: boolean) => { const a = await ask({ title: on ? 'Suspend this person?' : 'Restore this account?', confirm: on ? 'Suspend' : 'Restore', fields: [{ name: 'why', label: 'Reason', required: on, max: 300 }] }); if (a) await run(() => admin.setSuspended(id, on, a.why), { ok: 'Saved', refresh: ['admin', 'products', 'stores'] }); };
  return <div className="grid gap-4"><SearchBox label="Name, username, email or store" onSearch={(v) => { setQ(v); setPage(0); }} /><Load query={query}>{(list) => <div>{list.map((u) => (
    <div key={u.id} className={row}><div className="min-w-0"><b>{u.full_name || u.username}</b> <span className="text-slate">@{u.username}</span><span className="block break-words text-sm text-slate">{u.email}, joined {dateTime(u.created_at)}</span><Link className="text-sm underline" to={`/store/${u.store_slug}`}>{u.store_name}</Link></div>
      <div className="flex items-center gap-2">{u.suspended_at && <span className="tag">Suspended</span>}{can('moderator') && <button className="btn" disabled={busy} onClick={() => toggle(u.id, !u.suspended_at)}>{u.suspended_at ? 'Restore' : 'Suspend'}</button>}</div></div>))}{!list.length && <p className="text-slate">Nobody matches.</p>}<div className="pt-4"><Pager page={page} full={list.length === 50} go={setPage} /></div></div>}</Load></div>;
}

export function AdminProducts() {
  const [q, setQ] = useState(''), [page, setPage] = useState(0);
  const query = useQuery({ queryKey: ['admin', 'products', q, page], queryFn: () => admin.products(q, page * 50) });
  const { run, busy } = useAction();
  const { ask } = useFeedback();
  const can = useCan();
  const refresh = ['admin', 'products'];
  const remove = async (id: string, on: boolean) => { const a = await ask({ title: on ? 'Remove this listing?' : 'Restore this listing?', confirm: on ? 'Remove' : 'Restore', fields: on ? [{ name: 'why', label: 'Reason the seller will see', required: true, max: 300 }] : [] }); if (a) await run(() => admin.setRemoved(id, on, a.why ?? ''), { ok: 'Saved', refresh }); };
  return <div className="grid gap-4"><SearchBox label="Listing or store" onSearch={(v) => { setQ(v); setPage(0); }} /><Load query={query}>{(list) => <div>{list.map((p) => (
    <div key={p.id} className={row}><div className="min-w-0"><Link className="break-words font-bold underline" to={`/product/${p.id}`}>{p.name}</Link><span className="block text-slate">{p.store.name}, {rupiah(p.price)}</span>{p.removed_at ? <span className="tag">Removed</span> : !p.live && <span className="tag">Not visible</span>}</div>
      <div className="flex gap-2">{can('catalog') && <button className="btn" disabled={busy} onClick={() => run(() => admin.setFeatured(p.id, !p.is_featured), { ok: 'Saved', refresh })}>{p.is_featured ? 'Unfeature' : 'Feature'}</button>}{can('moderator') && <button className="btn" disabled={busy} onClick={() => remove(p.id, !p.removed_at)}>{p.removed_at ? 'Restore' : 'Remove'}</button>}</div></div>))}{!list.length && <p className="text-slate">No listings.</p>}<div className="pt-4"><Pager page={page} full={list.length === 50} go={setPage} /></div></div>}</Load></div>;
}

export function AdminOrders() {
  const [page, setPage] = useState(0);
  const query = useQuery({ queryKey: ['admin', 'orders', page], queryFn: () => admin.orders(page * 50) });
  return <Load query={query}>{(list) => <div className="grid gap-4">{list.map((o) => <OrderCard key={o.id} order={o} who={`${o.buyer?.name ?? 'Buyer'} from ${o.store?.name ?? 'store'}`} />)}{!list.length && <p className="text-slate">No orders yet.</p>}<Pager page={page} full={list.length === 50} go={setPage} /></div>}</Load>;
}
