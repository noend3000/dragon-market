import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Flag, MessageCircle, ShoppingCart } from 'lucide-react';
import { useAction } from '../../components/feedback';
import { Empty, Load, Page } from '../../components/ui';
import { useCart, useCategories } from '../../hooks/queries';
import { setCartQuantity } from '../../services/buying';
import { getProduct, searchProducts } from '../../services/products';
import type { ProductDetail } from '../../types';
import { plural, rupiah } from '../../utils/format';
import { useAuth } from '../auth/AuthProvider';
import { foodFacts } from '../food/FoodFacts';
import { StoreCard } from '../marketplace/StoreCard';
import { useContact } from '../messaging/useContact';
import { ReviewList } from '../reviews/ReviewList';
import { useReport } from '../reviews/useReport';
import { FavoriteButton, ProductGrid, ProductPhoto } from './ProductCard';

export function ProductPage() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['products', 'detail', id], queryFn: () => getProduct(id), enabled: /^[0-9a-f-]{36}$/.test(id) });
  const gone = <Page title="Listing not available"><Empty title="This listing was removed or paused" action={<Link className="btn btn-primary" to="/market">Browse the market</Link>}>The seller may bring it back later.</Empty></Page>;
  if (query.fetchStatus === 'idle' && query.isPending) return gone;
  return <Load query={query}>{(p) => p ? <Detail key={p.id} p={p} /> : gone}</Load>;
}

function Gallery({ p }: { p: ProductDetail }) {
  const strip = useRef<HTMLDivElement>(null);
  const move = (by: number) => strip.current?.scrollBy({ left: by * strip.current.clientWidth, behavior: 'smooth' });
  return (
    <div className="relative">
      <div ref={strip} tabIndex={0} role="group" aria-label={plural(p.images.length, 'photo')} className="flex snap-x snap-mandatory overflow-x-auto rounded-2xl"
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); } if (e.key === 'ArrowRight') { e.preventDefault(); move(1); } }}>
        {(p.images.length ? p.images : [null]).map((path, n) => <ProductPhoto key={path ?? n} path={path} category={p.category_id} alt={`${p.name}, photo ${n + 1}`} className="w-full flex-none snap-start" />)}
      </div>
      {p.images.length > 1 && <div className="absolute bottom-3 right-3 flex gap-2">
        <button aria-label="Previous photo" className="btn !px-3" onClick={() => move(-1)}><ChevronLeft className="h-5 w-5" /></button>
        <button aria-label="Next photo" className="btn !px-3" onClick={() => move(1)}><ChevronRight className="h-5 w-5" /></button></div>}
    </div>
  );
}

function Detail({ p }: { p: ProductDetail }) {
  const { userId } = useAuth();
  const navigate = useNavigate();
  const { run, busy } = useAction();
  const { contact, busy: opening } = useContact();
  const report = useReport();
  const cart = useCart();
  const [quantity, setQuantity] = useState(String(p.min_order));
  const category = useCategories().data?.find((c) => c.id === p.category_id);
  const related = useQuery({ queryKey: ['products', 'related', p.id], queryFn: () => searchProducts({ category: p.category_id, exclude: p.id, limit: 4 }) });
  const own = p.store.owner_id === userId;
  const available = p.live && p.stock >= p.min_order;
  const add = () => {
    if (!userId) return navigate('/login', { state: { next: `/product/${p.id}` } });
    const already = cart.data?.find((i) => i.product_id === p.id)?.quantity ?? 0;
    return run(() => setCartQuantity(p.id, already + Math.max(1, Math.floor(Number(quantity) || 0))), { ok: 'Added to your cart', refresh: ['cart'] });
  };
  const facts: [string, ReactNode][] = [
    ['Category', category && <Link className="underline" to={`${p.is_food ? '/food' : '/market'}?category=${category.id}`}>{category.name}</Link>],
    ['Condition', !p.is_food && (p.condition === 'new' ? 'New' : 'Used')],
    ['Stock', available ? `${p.stock} available` : 'Not available'],
    ['Pickup or delivery', [p.allows_pickup && 'Pickup', p.allows_delivery && 'Delivery'].filter(Boolean).join(' or ')],
    ['Seller location', p.location], ['Arrangements', p.fulfilment_note],
    ...(p.food ? foodFacts(p.food, p.min_order) : []),
  ];
  return (
    <div className="wrap grid gap-9 py-8">
      <title>{`${p.name} | Dragon Market`}</title>
      <div className="grid items-start gap-7 md:grid-cols-2 md:gap-9">
        <Gallery p={p} />
        <div className="grid min-w-0 gap-4">
          <div className="flex items-start justify-between gap-3"><h1 className="min-w-0 break-words">{p.name}</h1><FavoriteButton id={p.id} name={p.name} className="flex-none border border-line" /></div>
          <strong className="font-display text-3xl">{rupiah(p.price)}</strong>
          {p.food?.made_to_order && <span className="tag justify-self-start">Made to order</span>}
          {!p.live && <p className="text-danger">{p.removed_at ? `Removed by a moderator. ${p.removed_reason ?? ''}` : p.expired ? 'Past its best-before date, so buyers can’t see it.' : 'Buyers can’t see this listing right now.'}</p>}
          {own ? <Link className="btn btn-primary justify-self-start" to={`/seller/edit/${p.id}`}>Edit listing</Link> : (
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="flex items-center gap-2 font-semibold">Quantity<input type="number" className="input !w-24" min={p.min_order} max={p.stock} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></label>
              <button className="btn btn-gold" disabled={!available || busy} onClick={add}><ShoppingCart className="h-5 w-5" aria-hidden />Add to cart</button>
              <button className="btn" disabled={opening} onClick={() => contact(p.store.owner_id, { product: p.id, label: p.name })}><MessageCircle className="h-5 w-5" aria-hidden />Contact seller</button>
            </div>)}
          <p className="whitespace-pre-wrap break-words">{p.description}</p>
          <StoreCard store={{ ...p.store, ...p.seller }} />
          <dl className="grid grid-cols-[minmax(110px,170px)_minmax(0,1fr)]">{facts.filter(([, v]) => v).map(([k, v]) => [
            <dt key={k} className="border-b border-line py-2 pr-3 text-slate">{k}</dt>, <dd key={k + 'v'} className="break-words border-b border-line py-2">{v}</dd>])}</dl>
          <p className="text-sm text-slate">You pay the seller directly. Dragon Market doesn’t hold or guarantee payments.</p>
          {!own && <button className="btn btn-text justify-self-start !px-0" onClick={() => report('product', p.id, p.is_food)}><Flag className="h-4 w-4" aria-hidden />Report listing</button>}
        </div>
      </div>
      <section className="grid gap-4"><h2>Product reviews</h2><ReviewList product={p.id} /></section>
      {!!related.data?.items.length && <section className="grid gap-4"><h2>Related products</h2><ProductGrid items={related.data.items} /></section>}
    </div>
  );
}
