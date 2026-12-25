import { Link, useParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Flag, MessageCircle } from 'lucide-react';
import { Avatar, Empty, Load, Loading, Page, Stars } from '../../components/ui';
import { getStore, searchProducts } from '../../services/products';
import type { Store } from '../../types';
import { plural } from '../../utils/format';
import { useAuth } from '../auth/AuthProvider';
import { useContact } from '../messaging/useContact';
import { ProductGrid } from '../products/ProductCard';
import { ReviewList } from '../reviews/ReviewList';
import { useReport } from '../reviews/useReport';

export function StorePage() {
  const { slug = '' } = useParams();
  const query = useQuery({ queryKey: ['stores', slug], queryFn: () => getStore(slug) });
  return <Load query={query}>{(s) => s ? <Shop s={s} /> : <Page title="Store not found"><Link className="btn btn-primary justify-self-start" to="/market">Browse the market</Link></Page>}</Load>;
}
function Shop({ s }: { s: Store }) {
  const { userId } = useAuth();
  const { contact, busy } = useContact();
  const report = useReport();
  const products = useInfiniteQuery({
    queryKey: ['products', 'store', s.id], initialPageParam: 0,
    queryFn: ({ pageParam }) => searchProducts({ store: s.id, available: false, offset: pageParam }),
    getNextPageParam: (last, pages) => (pages.length * 24 < last.total ? pages.length * 24 : undefined),
  });
  const items = products.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <Page title={s.name}>
      <div className="flex items-start gap-4"><Avatar name={s.name} path={s.image_path} size="h-20 w-20" />
        <div className="grid min-w-0 gap-1"><div className="flex flex-wrap items-center gap-3"><Stars value={s.rating_avg} count={s.rating_count} /><span className="text-slate">{plural(s.completed_orders, 'completed order')}</span>{!s.is_open && <span className="tag">Closed for now</span>}</div>
          <p className="whitespace-pre-wrap break-words">{s.description}</p><p className="text-slate">{s.city}</p></div></div>
      {s.owner_id !== userId && <div className="flex flex-wrap gap-2"><button className="btn" disabled={busy} onClick={() => contact(s.owner_id)}><MessageCircle className="h-5 w-5" aria-hidden />Message seller</button><button className="btn btn-text" onClick={() => report('user', s.owner_id)}><Flag className="h-4 w-4" aria-hidden />Report</button></div>}
      {products.isPending ? <Loading /> : products.isError ? <Empty title="The products didn’t load" action={<button className="btn" onClick={() => products.refetch()}>Try again</button>} /> : items.length ? <ProductGrid items={items} /> : <Empty title="No listings right now">Check back later.</Empty>}
      {products.hasNextPage && <button className="btn justify-self-center" onClick={() => products.fetchNextPage()}>Show more</button>}
      <h2>Reviews</h2><ReviewList store={s.id} />
    </Page>
  );
}
