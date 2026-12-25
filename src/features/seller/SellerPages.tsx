import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAction, useFeedback } from '../../components/feedback';
import { Empty, Load } from '../../components/ui';
import { storeStats } from '../../services/buying';
import { deleteProduct, getProduct, myProducts, setProductStatus } from '../../services/products';
import type { ProductCardData, ProductStatus } from '../../types';
import { rupiah } from '../../utils/format';
import { removeImages } from '../../utils/images';
import { useAuth } from '../auth/AuthProvider';
import { ProductPhoto } from '../products/ProductCard';
import { SellerOrders } from './SellerOrders';

export const Stat = ({ value, label }: { value: string | number; label: string }) => <div className="rounded-2xl bg-sky-soft p-4"><b className="block break-words font-display text-[28px] leading-tight">{value}</b>{label}</div>;
const useStats = () => { const { userId } = useAuth(); return useQuery({ queryKey: ['store-stats', userId], queryFn: storeStats }); };

export function SellerOverview() {
  const { account } = useAuth();
  const stats = useStats();
  return <Load query={stats}>{(s) => (
    <div className="grid gap-6">
      {!account!.store.description && <Empty title="Tell buyers about your store" action={<Link className="btn btn-primary" to="/seller/settings">Complete my store</Link>}>Add a description, a picture and your area.</Empty>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat value={s.pending} label="requests waiting" /><Stat value={s.on_sale} label="products on sale" /><Stat value={s.completed} label="completed orders" /><Stat value={rupiah(s.revenue)} label="payments you confirmed" /></div>
      {s.pending > 0 ? <><h2>Waiting for your answer</h2><SellerOrders only="pending" /></> : <Empty title="No requests waiting" action={<Link className="btn btn-primary" to="/seller/new">Add a product</Link>}>New requests land here and in your notifications.</Empty>}
    </div>)}</Load>;
}

const state = (p: ProductCardData) => p.removed_at ? `Removed by a moderator${p.removed_reason ? `: ${p.removed_reason}` : ''}` : p.expired ? 'Past its best-before date, hidden from buyers' : p.status === 'sold' ? 'Marked as sold' : p.status === 'paused' ? 'Paused' : p.stock < p.min_order ? 'Out of stock' : p.live ? 'On sale' : 'Your store is closed';

export function SellerProducts() {
  const { userId } = useAuth();
  const products = useQuery({ queryKey: ['products', 'mine', userId], queryFn: myProducts });
  const { run, busy } = useAction();
  const { ask } = useFeedback();
  const change = (p: ProductCardData, status: ProductStatus) => run(() => setProductStatus(p.id, status), { ok: 'Saved', refresh: ['products', 'store-stats'] });
  const remove = async (p: ProductCardData) => {
    if (!(await ask({ title: 'Delete this listing?', body: `“${p.name}” and its reviews will be gone for good. Past orders keep their details.`, confirm: 'Delete listing' }))) return;
    await run(async () => { const images = (await getProduct(p.id))?.images ?? []; await deleteProduct(p.id); await removeImages('product-images', images); }, { ok: 'Listing deleted', refresh: ['products', 'store-stats'] });
  };
  return <Load query={products}>{(list) => list.length ? <div>{list.map((p) => (
    <div key={p.id} className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-3 border-b border-line py-3 md:grid-cols-[72px_minmax(0,1fr)_auto]">
      <ProductPhoto path={p.image} category={p.category_id} alt="" className="rounded-xl" />
      <div><Link className="break-words font-bold underline" to={`/product/${p.id}`}>{p.name}</Link><span className="block">{rupiah(p.price)}, {p.stock} in stock</span><span className={`text-sm ${state(p) === 'On sale' ? 'text-slate' : 'text-danger'}`}>{state(p)}</span></div>
      <div className="col-span-2 flex flex-wrap gap-2 md:col-span-1"><Link className="btn" to={`/seller/edit/${p.id}`}>Edit</Link>
        <button className="btn" disabled={busy} onClick={() => change(p, p.status === 'active' ? 'paused' : 'active')}>{p.status === 'active' ? 'Pause' : 'Put on sale'}</button>
        {p.status !== 'sold' && <button className="btn" disabled={busy} onClick={() => change(p, 'sold')}>Mark sold</button>}
        <button className="btn btn-text !text-danger" disabled={busy} onClick={() => remove(p)}>Delete</button></div>
    </div>))}</div> : <Empty title="No products yet" action={<Link className="btn btn-primary" to="/seller/new">Add a product</Link>}>Your listings will show here.</Empty>}</Load>;
}

export function SellerStats() {
  return <Load query={useStats()}>{(s) => (
    <div className="grid gap-6">
      <div className="grid gap-3 sm:grid-cols-3"><Stat value={rupiah(s.revenue)} label="payments you confirmed" /><Stat value={s.paid_orders} label="paid orders" /><Stat value={rupiah(s.paid_orders ? s.revenue / s.paid_orders : 0)} label="average order" /></div>
      {s.top.length ? <><h2>Sales by product</h2><div className="grid gap-3">{s.top.map((t) => <div key={t.name}><div className="flex justify-between gap-3"><span className="min-w-0 break-words">{t.name}, {t.quantity} sold</span><b>{rupiah(t.revenue)}</b></div><div className="h-3 rounded bg-gold" style={{ width: `${Math.max(2, (t.revenue / s.top[0].revenue) * 100)}%` }} /></div>)}</div></> : <p className="text-slate">Sales appear once you confirm a payment.</p>}
    </div>)}</Load>;
}
