import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { SlidersHorizontal } from 'lucide-react';
import { Empty, Loading, Page } from '../../components/ui';
import { useCategories } from '../../hooks/queries';
import { searchProducts } from '../../services/products';
import { errorMessage } from '../../utils/errors';
import { DIETARY, plural } from '../../utils/format';
import { ProductGrid } from '../products/ProductCard';

const SIZE = 24;
export function MarketPage({ food = false }: { food?: boolean }) {
  // Filters live in the address, so a search can be bookmarked or shared.
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const categories = useCategories().data?.filter((c) => c.is_active && (!food || c.is_food)) ?? [];
  const get = (k: string) => params.get(k) ?? '';
  const set = (k: string, v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  const number = (k: string) => (/^\d+$/.test(get(k)) ? Number(get(k)) : undefined);
  const category = get('category');
  const showDiet = food || categories.find((c) => c.id === category)?.is_food;
  const results = useInfiniteQuery({
    queryKey: ['products', 'search', food, params.toString()],
    queryFn: ({ pageParam }) => searchProducts({ query: get('q'), category, food: food || undefined, min: number('min'), max: number('max'), condition: get('condition'), dietary: showDiet ? get('dietary') : '', available: get('all') !== '1', sort: get('sort') || 'newest', limit: SIZE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (pages.length * SIZE < last.total ? pages.length * SIZE : undefined),
  });
  const items = results.data?.pages.flatMap((p) => p.items) ?? [];
  const total = results.data?.pages[0]?.total ?? 0;
  const filtered = [...params.keys()].some((k) => k !== 'sort');
  const select = (k: string, label: string, options: [string, string][]) => (
    <label className="field">{label}<select className="input" value={get(k)} onChange={(e) => set(k, e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
  const price = (k: string, label: string) => (
    <label className="field">{label}<input key={get(k)} className="input" inputMode="numeric" defaultValue={get(k)} onBlur={(e) => { const v = e.target.value.replace(/\D/g, ''); if (v !== get(k)) set(k, v); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>
  );

  return (
    <Page title={food ? 'Food & Drinks' : 'Marketplace'} aside={<button className="btn lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}><SlidersHorizontal className="h-5 w-5" aria-hidden />Filters</button>}>
      <div className="grid items-start gap-7 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside aria-label="Filters" className={`panel gap-4 ${open ? 'grid' : 'hidden'} lg:grid`}>
          {select('category', 'Category', [['', 'All'], ...categories.map((c) => [c.id, c.name] as [string, string])])}
          <div className="grid grid-cols-2 gap-3">{price('min', 'Min Rp')}{price('max', 'Max Rp')}</div>
          {showDiet ? select('dietary', 'Dietary (seller’s claim)', [['', 'Any'], ...Object.entries(DIETARY)]) : select('condition', 'Condition', [['', 'New and used'], ['new', 'New'], ['used', 'Used']])}
          <label className="check"><input type="checkbox" checked={get('all') !== '1'} onChange={(e) => set('all', e.target.checked ? '' : '1')} />Available now only</label>
          {filtered && <button className="btn" onClick={() => setParams({})}>Clear filters</button>}
        </aside>
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status">{results.isSuccess && <>{plural(total, 'listing')}{get('q') && ` for “${get('q')}”`}</>}</p>
            <select aria-label="Sort" className="input !w-auto" value={get('sort')} onChange={(e) => set('sort', e.target.value)}><option value="">Newest</option><option value="price_asc">Lowest price</option><option value="price_desc">Highest price</option><option value="popular">Most ordered</option></select>
          </div>
          {results.isPending ? <Loading /> : results.isError ? <Empty title="This didn’t load" action={<button className="btn btn-primary" onClick={() => results.refetch()}>Try again</button>}>{errorMessage(results.error)}</Empty>
            : items.length ? <ProductGrid items={items} />
              : filtered ? <Empty title="Nothing matches those filters" action={<button className="btn btn-primary" onClick={() => setParams({})}>Clear filters</button>}>Try a wider price range or a different word.</Empty>
                : <Empty title={food ? 'No food listed yet' : 'No listings yet'} action={<Link className="btn btn-primary" to="/seller/new">Create a listing</Link>}>Be the first to put something on the table.</Empty>}
          {results.hasNextPage && <button className="btn justify-self-center" disabled={results.isFetchingNextPage} onClick={() => results.fetchNextPage()}>Show more</button>}
        </div>
      </div>
    </Page>
  );
}
