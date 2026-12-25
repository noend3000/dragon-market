import { useQuery } from '@tanstack/react-query';
import { Load, Stars } from '../../components/ui';
import { listReviews } from '../../services/products';
import { dateTime } from '../../utils/format';
import { useReport } from './useReport';

export function ReviewList({ store, product }: { store?: string; product?: string }) {
  const query = useQuery({ queryKey: ['reviews', store ?? null, product ?? null], queryFn: () => listReviews({ store, product }) });
  const report = useReport();
  return <Load query={query}>{(items) => items.length ? (
    <div className="grid gap-3">{items.map((r) => (
      <article key={r.id} className="panel grid gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2"><Stars value={r.rating} />{r.buyer_name}</span><span className="text-sm text-slate">{dateTime(r.created_at)}</span></div>
        {r.body && <p className="whitespace-pre-wrap break-words">{r.body}</p>}
        <button className="btn btn-text justify-self-start !px-0 text-sm" onClick={() => report('review', r.id)}>Report review</button>
      </article>))}</div>
  ) : <p className="text-slate">No reviews yet. Only buyers with a completed order can write one.</p>}</Load>;
}
