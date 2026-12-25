import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useAction, useFeedback } from '../../components/feedback';
import { Empty, Load } from '../../components/ui';
import { useCategories } from '../../hooks/queries';
import { getProduct, saveProduct } from '../../services/products';
import type { Category, FoodDetails, ProductDetail } from '../../types';
import { UserError, errorMessage } from '../../utils/errors';
import { imageUrl, removeImages, uploadImage } from '../../utils/images';
import { useAuth } from '../auth/AuthProvider';
import { FoodFields, emptyFood } from '../food/FoodFields';

export function ProductForm() {
  const { id } = useParams();
  const { userId } = useAuth();
  const categories = useCategories();
  // Always fetch fresh values, so an old copy never overwrites current stock.
  const product = useQuery({ queryKey: ['product-edit', id], queryFn: () => getProduct(id!), enabled: !!id, gcTime: 0, staleTime: Infinity });
  return <Load query={categories}>{(all) => id ? <Load query={product}>{(p) => p && p.store.owner_id === userId ? <Form categories={all} product={p} /> : <Empty title="Listing not found" action={<Link className="btn" to="/seller/products">My products</Link>} />}</Load> : <Form categories={all} />}</Load>;
}

function Form({ categories, product }: { categories: Category[]; product?: ProductDetail }) {
  const { account } = useAuth();
  const navigate = useNavigate();
  const { toast } = useFeedback();
  const { run, busy } = useAction();
  const [images, setImages] = useState(product?.images ?? []);
  const [uploading, setUploading] = useState(0);
  const [confirmed, setConfirmed] = useState(!!product);
  const [food, setFood] = useState<FoodDetails>(product?.food ?? emptyFood);
  const [v, setV] = useState({
    category_id: product?.category_id ?? '', name: product?.name ?? '', description: product?.description ?? '', price: product ? String(product.price) : '', stock: product ? String(product.stock) : '',
    min_order: String(product?.min_order ?? 1), condition: product?.condition ?? 'new', allows_pickup: product?.allows_pickup ?? true, allows_delivery: product?.allows_delivery ?? false,
    fulfilment_note: product?.fulfilment_note ?? '', location: product?.location ?? (account!.store.city || account!.city),
  });
  const set = (patch: Partial<typeof v>) => setV((old) => ({ ...old, ...patch }));
  const isFood = categories.find((c) => c.id === v.category_id)?.is_food ?? false;

  const addPhotos = async (files: File[]) => {
    const chosen = files.slice(0, 6 - images.length);
    if (chosen.length < files.length) toast('You can add up to 6 photos.');
    setUploading(chosen.length);
    for (const file of chosen) {
      try { const path = await uploadImage('product-images', account!.id, file); setImages((old) => [...old, path]); }
      catch (error) { console.error(error); toast(errorMessage(error)); }
      setUploading((n) => n - 1);
    }
  };
  const submit = () => run(async () => {
    if (!images.length) throw new UserError('Add at least one photo.');
    if (!v.allows_pickup && !v.allows_delivery) throw new UserError('Choose pickup, delivery or both.');
    if (isFood && !food.available_days.length) throw new UserError('Choose at least one day.');
    const id = await saveProduct(product?.id ?? null, { ...v, price: Number(v.price), stock: Number(v.stock), min_order: Number(v.min_order) || 1 }, isFood ? food : null, images, confirmed);
    await removeImages('product-images', (product?.images ?? []).filter((p) => !images.includes(p)));
    navigate(`/product/${id}`);
  }, { ok: product ? 'Changes saved' : 'Your listing is live', refresh: ['products', 'store-stats'] });

  const number = (key: 'price' | 'stock' | 'min_order', label: string, min: number, max: number) => <label className="field">{label}<input type="number" inputMode="numeric" step={1} min={min} max={max} required className="input" value={v[key]} onChange={(e) => set({ [key]: e.target.value })} /></label>;
  const section = 'panel grid gap-4';
  const legend = 'px-2 font-display text-lg font-bold';
  return (
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <h2>{product ? 'Edit listing' : 'Add product'}</h2>
      <fieldset className={section}><legend className={legend}>The basics</legend>
        <label className="field">Category<select required className="input" value={v.category_id} onChange={(e) => set({ category_id: e.target.value })}><option value="">Choose a category</option>
          {[true, false].map((f) => <optgroup key={String(f)} label={f ? 'Food and drinks' : 'General products'}>{categories.filter((c) => c.is_food === f && (c.is_active || c.id === product?.category_id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}</select></label>
        <label className="field">{isFood ? 'Food name' : 'Product name'}<input required minLength={2} maxLength={120} className="input" value={v.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label className="field">Description<textarea required maxLength={4000} className="input min-h-[120px]" value={v.description} onChange={(e) => set({ description: e.target.value })} /></label>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{number('price', 'Price (Rp)', 1, 10_000_000_000)}{number('stock', 'Stock', 0, 100_000)}{number('min_order', 'Minimum order', 1, 1000)}
          {!isFood && <label className="field">Condition<select className="input" value={v.condition} onChange={(e) => set({ condition: e.target.value as 'new' | 'used' })}><option value="new">New</option><option value="used">Used</option></select></label>}</div>
      </fieldset>
      <fieldset className={section}><legend className={legend}>Photos</legend><p className="text-slate">Add 1 to 6. The first one is the cover.</p>
        <div className="flex flex-wrap gap-3">{images.map((path, n) => <figure key={path} className="grid gap-1"><img src={imageUrl('product-images', path)} alt={`Photo ${n + 1}`} className="h-28 w-28 rounded-xl object-cover" /><div className="flex justify-between">
          <button type="button" className="btn !px-3" aria-label={`Move photo ${n + 1} earlier`} disabled={!n} onClick={() => setImages((old) => { const next = [...old]; [next[n - 1], next[n]] = [next[n], next[n - 1]]; return next; })}><ArrowLeft className="h-4 w-4" /></button>
          <button type="button" className="btn !px-3" aria-label={`Remove photo ${n + 1}`} onClick={() => setImages((old) => old.filter((p) => p !== path))}><Trash2 className="h-4 w-4" /></button></div></figure>)}</div>
        {uploading > 0 ? <p role="status">Uploading, {uploading} left…</p> : images.length < 6 && <input type="file" multiple aria-label="Add photos" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; void addPhotos(files); }} />}
      </fieldset>
      {isFood && <FoodFields value={food} onChange={(patch) => setFood((old) => ({ ...old, ...patch }))} section={section} legend={legend} />}
      <fieldset className={section}><legend className={legend}>Handover</legend>
        <div className="flex flex-wrap gap-5"><label className="check"><input type="checkbox" checked={v.allows_pickup} onChange={(e) => set({ allows_pickup: e.target.checked })} />Pickup</label><label className="check"><input type="checkbox" checked={v.allows_delivery} onChange={(e) => set({ allows_delivery: e.target.checked })} />Delivery</label></div>
        <label className="field">Seller location or service area<span className="hint">This is public. Use an area, not your home address.</span><input required minLength={2} maxLength={120} className="input" value={v.location} onChange={(e) => set({ location: e.target.value })} /></label>
        <label className="field">Pickup schedule or delivery details<input maxLength={400} className="input" placeholder="Weekdays 16:00 to 19:00" value={v.fulfilment_note} onChange={(e) => set({ fulfilment_note: e.target.value })} /></label>
      </fieldset>
      <label className="check"><input type="checkbox" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /><span>{isFood ? 'I’m allowed to sell this food, I hold any permits it needs, and it follows the ' : 'I have the legal right to sell this, and it follows the '}<Link className="underline" target="_blank" to="/help/rules">prohibited items</Link>{isFood && <> and <Link className="underline" target="_blank" to="/help/food-safety">food safety</Link></>} rules.</span></label>
      <div className="flex gap-2"><button className="btn btn-gold" disabled={busy || uploading > 0}>{product ? 'Save changes' : 'Publish listing'}</button><Link className="btn" to="/seller/products">Cancel</Link></div>
    </form>
  );
}
