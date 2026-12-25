import { Link } from 'react-router-dom';
import { Avatar, Stars } from '../../components/ui';
import type { Store } from '../../types';
export const StoreCard = ({ store: s }: { store: Pick<Store, 'slug' | 'name' | 'image_path' | 'rating_avg' | 'rating_count'> }) => (
  <Link to={`/store/${s.slug}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 hover:border-gold">
    <Avatar name={s.name} path={s.image_path} /><span className="grid min-w-0"><b className="break-words">{s.name}</b><Stars value={s.rating_avg} count={s.rating_count} /></span>
  </Link>
);
