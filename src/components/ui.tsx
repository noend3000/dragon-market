import { Component, type ReactNode } from 'react';
import { Star } from 'lucide-react';
import type { UseQueryResult } from '@tanstack/react-query';
import { imageUrl, type Bucket } from '../utils/images';
import { errorMessage } from '../utils/errors';

export function Page({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="wrap grid gap-6 py-8 sm:py-10">
      <title>{`${title} | Dragon Market`}</title>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="min-w-0 break-words">{title}</h1>{aside}</div>
      {children}
    </div>
  );
}
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="grid justify-items-start gap-3 rounded-2xl bg-sky-soft p-7"><h3>{title}</h3>{children && <p>{children}</p>}{action}</div>;
}
export const Loading = ({ label = 'Loading' }: { label?: string }) => (
  <div role="status" className="product-grid"><span className="sr-only">{label}</span>
    {[0, 1, 2, 3].map((n) => <div key={n} className="aspect-[3/4] animate-pulse rounded-2xl bg-sky-soft" />)}
  </div>
);
/** Shows loading and error states for a query, then the data. */
export function Load<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) return (
    <Empty title="This didn’t load" action={<button className="btn btn-primary" onClick={() => query.refetch()}>Try again</button>}>{errorMessage(query.error)}</Empty>
  );
  return <Loading />;
}
export const Stars = ({ value, count }: { value: number; count?: number }) =>
  count === 0 ? <span className="text-sm text-slate">No reviews yet</span> : (
    <span className="inline-flex items-center gap-1"><Star aria-hidden className="h-4 w-4 fill-gold text-gold" /><b>{Number(value).toFixed(count === undefined ? 0 : 1)}</b>
      <span className="sr-only">out of 5 stars</span>{count !== undefined && <span className="text-slate">({count})</span>}</span>
  );
export function Avatar({ name, path, size = 'h-12 w-12', bucket = 'profile-images' }: { name: string; path?: string | null; size?: string; bucket?: Bucket }) {
  return (
    <span className={`${size} grid flex-none place-items-center overflow-hidden rounded-xl bg-navy font-display text-xl font-bold text-white`}>
      {path ? <img src={imageUrl(bucket, path)} alt="" className="h-full w-full object-cover" /> : (name || '?').charAt(0).toUpperCase()}
    </span>
  );
}
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch(error: unknown) { console.error(error); }
  override render() {
    if (!this.state.failed) return this.props.children;
    return <Page title="Something went wrong"><Empty title="This page stopped working" action={<button className="btn btn-primary" onClick={() => location.assign('/')}>Go to the homepage</button>}>Your orders and messages are safe.</Empty></Page>;
  }
}
