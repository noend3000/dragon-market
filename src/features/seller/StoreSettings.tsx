import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction } from '../../components/feedback';
import { Avatar } from '../../components/ui';
import { updateStore } from '../../services/products';
import { removeImages, uploadImage } from '../../utils/images';
import { useAuth } from '../auth/AuthProvider';

export function StoreSettings() {
  const { account } = useAuth();
  const store = account!.store;
  const [photo, setPhoto] = useState<File | null>(null);
  const { run, busy } = useAction();
  const save = (form: HTMLFormElement) => run(async () => {
    const d = new FormData(form);
    const image_path = photo ? await uploadImage('profile-images', account!.id, photo) : store.image_path;
    await updateStore(store.id, { name: String(d.get('name')).trim(), description: String(d.get('description')).trim(), city: String(d.get('city')).trim(), is_open: d.get('open') === 'on', image_path });
    if (photo && store.image_path) await removeImages('profile-images', [store.image_path]);
    setPhoto(null);
  }, { ok: 'Store saved', refresh: ['account', 'stores', 'products'] });
  return (
    <form className="panel grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(e.currentTarget); }}>
      <div className="flex flex-wrap items-center gap-4"><Avatar name={store.name} path={store.image_path} size="h-20 w-20" /><label className="field">Store picture<input type="file" accept="image/jpeg,image/png,image/webp" className="text-sm font-normal" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></label></div>
      <label className="field">Store name<input name="name" className="input" required minLength={2} maxLength={80} defaultValue={store.name} /></label>
      <label className="field">Description<textarea name="description" className="input min-h-[110px]" maxLength={1000} defaultValue={store.description} /></label>
      <label className="field">City or area<input name="city" className="input" maxLength={80} defaultValue={store.city} /></label>
      <label className="check"><input type="checkbox" name="open" defaultChecked={store.is_open} />Store is open. When it’s closed, buyers can’t see your listings.</label>
      <div className="flex flex-wrap gap-2"><button className="btn btn-primary" disabled={busy}>Save store</button><Link className="btn" to={`/store/${store.slug}`}>View my store</Link></div>
    </form>
  );
}
