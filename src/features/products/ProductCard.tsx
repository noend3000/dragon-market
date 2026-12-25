import { Heart } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAction } from '../../components/feedback';
import { CategoryIcon } from '../../components/CategoryIcon';
import { useCategories, useFavorites } from '../../hooks/queries';
import { setFavorite } from '../../services/buying';
import type { ProductCardData } from '../../types';
import { dateOnly, rupiah } from '../../utils/format';
import { imageUrl } from '../../utils/images';
import { useAuth } from '../auth/AuthProvider';

export function ProductPhoto({ path, category, alt, className = '' }: { path?: string | null; category?: string; alt: string; className?: string }) {
  const icon = useCategories().data?.find((c) => c.id === category)?.icon;
  return (
    <div className={`grid aspect-square place-items-center overflow-hidden bg-sky-soft text-sky-deep ${className}`}>
      {path ? <img src={imageUrl('product-images', path)} alt={alt} loading="lazy" className="h-full w-full object-cover" /> : <CategoryIcon name={icon} className="h-1/3 w-1/3 stroke-[1.3]" />}
    </div>
  );
}

export function FavoriteButton({ id, name, className = '' }: { id: string; name: string; className?: string }) {
  const { userId } = useAuth();
  const saved = useFavorites().data?.some((p) => p.id === id) ?? false;
  const { run, busy } = useAction();
  const navigate = useNavigate();
  return (
    <button type="button" aria-pressed={saved} aria-label={`Save ${name}`} disabled={busy} className={`grid h-11 w-11 place-items-center rounded-full bg-white text-navy ${className}`}
      onClick={() => userId ? run(() => setFavorite(userId, id, !saved), { refresh: ['favorites'] }) : navigate('/login')}>
      <Heart className={`h-5 w-5 ${saved ? 'fill-gold text-gold' : ''}`} />
    </button>
  );
}

export function ProductCard({ product: p }: { product: ProductCardData }) {
  const available = p.live && p.stock >= p.min_order;
  const line = !available ? null : p.preorder_date ? `Preorder for ${dateOnly(p.preorder_date)}` : p.is_food && p.preparation_time ? `Ready in ${p.preparation_time}` : p.condition === 'used' ? 'Used' : null;
  return (
    <article className="relative flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition-colors hover:border-gold">
      <Link to={`/product/${p.id}`} className="grid gap-0.5 pb-3 [&>*:not(:first-child)]:mx-3">
        <ProductPhoto path={p.image} category={p.category_id} alt="" className="mb-2" />
        <strong className="font-display text-lg">{rupiah(p.price)}</strong>
        <span className="break-words font-semibold leading-snug">{p.name}</span>
        <span className="text-sm text-slate">{p.store.name}, {p.location}</span>
        {available ? line && <span className="text-sm">{line}</span> : <span className="text-sm text-danger">Not available</span>}
      </Link>
      <FavoriteButton id={p.id} name={p.name} className="absolute right-2 top-2" />
    </article>
  );
}
export const ProductGrid = ({ items }: { items: ProductCardData[] }) => <div className="product-grid">{items.map((p) => <ProductCard key={p.id} product={p} />)}</div>;
