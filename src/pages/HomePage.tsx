import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Handshake, Search, ShoppingCart, Star, Wallet } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { Empty, Load } from '../components/ui';
import { StoreCard } from '../features/marketplace/StoreCard';
import { ProductGrid } from '../features/products/ProductCard';
import { useCategories } from '../hooks/queries';
import { popularStores, searchProducts } from '../services/products';

const STEPS = [
  [ShoppingCart, 'Send a request', 'Fill one cart from any number of stores. Each seller gets their own order.'],
  [Handshake, 'The seller accepts', 'You agree on pickup or delivery and how to pay, in chat.'],
  [Wallet, 'Pay the seller directly', 'Dragon Market never holds or guarantees the money.'],
  [Star, 'Collect and review', 'Both sides confirm the order, then you can rate the store.'],
] as const;

export function HomePage() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [query, setQuery] = useState('');
  const categories = useCategories();
  const recent = useQuery({ queryKey: ['products', 'recent'], queryFn: () => searchProducts({ limit: 8 }) });
  const featured = useQuery({ queryKey: ['products', 'featured'], queryFn: () => searchProducts({ featured: true, limit: 4 }) });
  const food = useQuery({ queryKey: ['products', 'food'], queryFn: () => searchProducts({ food: true, sort: 'popular', limit: 8 }) });
  const stores = useQuery({ queryKey: ['stores', 'popular'], queryFn: popularStores });
  useEffect(() => { if (hash === '#categories' && categories.data) document.getElementById('categories')?.scrollIntoView(); }, [hash, categories.data]);

  return (
    <>
      <title>Dragon Market</title>
      <section className="overflow-hidden bg-navy text-white">
        <div className="wrap grid items-center gap-3 md:grid-cols-[5fr_7fr]">
          <div className="grid gap-5 pb-4 pt-8 md:py-8">
            <h1 className="!text-[clamp(34px,4.6vw,52px)] !leading-[1.03]">Homemade food, handmade things, great used finds</h1>
            <p className="text-lg text-sky-soft">Buy directly from people near you, or open your own store and start selling today.</p>
            <form role="search" className="flex overflow-hidden rounded-xl bg-white text-navy" onSubmit={(e) => { e.preventDefault(); navigate(`/market?q=${encodeURIComponent(query.trim())}`); }}>
              <input type="search" aria-label="Search the marketplace" placeholder="What are you looking for?" value={query} onChange={(e) => setQuery(e.target.value)} className="min-h-[56px] min-w-0 flex-1 px-4 text-base -outline-offset-4" />
              <button className="flex items-center gap-2 bg-gold-light px-5 font-semibold"><Search className="h-5 w-5" aria-hidden />Search</button>
            </form>
            <div className="flex flex-wrap gap-2"><Link className="btn" to="/market">Browse the market</Link><Link className="btn" to="/seller/new">Sell something</Link></div>
          </div>
          <img src="/images/hero.svg" width="680" height="520" alt="A blue dragon carrying a shopping bag above market stalls" className="w-full self-end" />
        </div>
      </section>

      <section id="categories" className="wrap grid scroll-mt-32 gap-4 py-10">
        <Load query={categories}>{(all) => <>{[true, false].map((isFood) => (
          <div key={String(isFood)} className="grid gap-3"><h2>{isFood ? 'Food and drinks' : 'Everything else'}</h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
              {all.filter((c) => c.is_active && c.is_food === isFood).map((c) => (
                <Link key={c.id} to={`${isFood ? '/food' : '/market'}?category=${c.id}`} className="flex min-h-[60px] items-center gap-2.5 rounded-xl bg-sky-soft px-3 py-2 font-semibold leading-tight hover:outline hover:outline-2 hover:outline-gold">
                  <CategoryIcon name={c.icon} className="h-5 w-5 flex-none text-sky-deep" /><span className="min-w-0">{c.name}</span></Link>
              ))}
            </div></div>
        ))}</>}</Load>
      </section>

      {!!featured.data?.items.length && <section className="wrap grid gap-4 pb-10"><h2>Featured products</h2><ProductGrid items={featured.data.items} /></section>}
      <section className="bg-mist py-10"><div className="wrap grid gap-4">
        <div className="flex items-center justify-between"><h2>Recently added</h2><Link className="btn" to="/market">See all</Link></div>
        <Load query={recent}>{(r) => r.items.length ? <ProductGrid items={r.items} /> : <Empty title="The stalls are ready for their first seller" action={<Link className="btn btn-primary" to="/seller/new">Create the first listing</Link>}>New listings appear here the moment someone publishes one.</Empty>}</Load>
      </div></section>
      {!!food.data?.items.length && <section className="wrap grid gap-4 py-10"><div className="flex items-center justify-between gap-3"><h2>Popular food and drinks</h2><Link className="btn" to="/food">See all food</Link></div><ProductGrid items={food.data.items} /></section>}
      {!!stores.data?.length && <section className="wrap grid gap-4 pb-10"><h2>Popular sellers</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{stores.data.map((s) => <StoreCard key={s.id} store={s} />)}</div></section>}

      <section className="wrap grid gap-6 py-10"><h2>How buying works</h2>
        <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4">{STEPS.map(([Icon, title, text]) => <div key={title} className="grid content-start gap-2"><Icon className="h-9 w-9 text-gold" aria-hidden /><h3>{title}</h3><p className="text-slate">{text}</p></div>)}</div>
      </section>
      <section className="bg-gold-light py-10"><div className="wrap flex flex-wrap items-center justify-between gap-5"><div className="grid gap-1.5"><h2>Your kitchen or workshop can be a store</h2><p>There’s no application and no invitation. Add photos, set a price and publish.</p></div><Link className="btn btn-primary" to="/seller/new">Start selling</Link></div></section>
    </>
  );
}
