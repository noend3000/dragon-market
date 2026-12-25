import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useAction } from '../../components/feedback';
import { Empty, Load, Page } from '../../components/ui';
import { useCart } from '../../hooks/queries';
import { checkout, setCartQuantity, type CheckoutGroup } from '../../services/buying';
import type { CartItem, Method } from '../../types';
import { rupiah } from '../../utils/format';
import { useAuth } from '../auth/AuthProvider';
import { ProductPhoto } from '../products/ProductCard';

const problem = ({ product: p, quantity }: CartItem) =>
  !p || !p.live || p.stock < 1 ? 'No longer available. Remove it to continue.' : quantity > p.stock ? `Only ${p.stock} left` : quantity < p.min_order ? `The minimum order is ${p.min_order}` : '';

export function CartPage() {
  const cart = useCart();
  return <Page title="Shopping cart"><Load query={cart}>{(items) => items.length ? <Cart items={items} /> : <Empty title="Your cart is empty" action={<Link className="btn btn-primary" to="/market">Browse the market</Link>}>Anything you add stays here on all your devices.</Empty>}</Load></Page>;
}

function Cart({ items }: { items: CartItem[] }) {
  const { account } = useAuth();
  const navigate = useNavigate();
  const { run, busy } = useAction();
  const groups = useMemo(() => {
    const map = new Map<string, CartItem[]>();
    for (const i of items) { const key = i.product?.store.id ?? ''; map.set(key, [...(map.get(key) ?? []), i]); }
    return [...map];
  }, [items]);
  const contents = items.map((i) => `${i.product_id}:${i.quantity}`).join();
  // One id per version of the cart: pressing the button twice can't create the orders twice.
  const checkoutId = useMemo(() => crypto.randomUUID(), [contents]); // eslint-disable-line react-hooks/exhaustive-deps
  const sum = (list: CartItem[]) => list.reduce((t, i) => t + (i.product?.price ?? 0) * i.quantity, 0);
  const setQuantity = (i: CartItem, n: number) => run(() => setCartQuantity(i.product_id, n), { refresh: ['cart'] });
  const methods = (list: CartItem[]) => (['pickup', 'delivery'] as Method[]).filter((m) => list.every((i) => !i.product || (m === 'pickup' ? i.product.allows_pickup : i.product.allows_delivery)));
  const blocked = items.some(problem) || groups.some(([, list]) => !methods(list).length);

  const submit = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const payload: CheckoutGroup[] = groups.map(([id]) => ({ store_id: id, method: data.get(`method-${id}`) as Method, preferred_time: String(data.get(`time-${id}`) ?? ''), note: String(data.get(`note-${id}`) ?? '') }));
    return run(async () => { await checkout(checkoutId, payload, sum(items)); navigate('/orders'); }, { ok: 'Request sent. The seller will answer soon.', refresh: ['cart', 'orders'] });
  };
  return (
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void submit(e.currentTarget); }}>
      {groups.map(([id, list]) => (
        <fieldset key={id} className="panel grid gap-4"><legend className="px-2 font-display text-lg font-bold">{list[0].product?.store.name ?? 'No longer available'}</legend>
          {list.map((i) => (
            <div key={i.product_id} className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-3 border-b border-line pb-3 sm:grid-cols-[72px_minmax(0,1fr)_auto]">
              <ProductPhoto path={i.product?.image} category={i.product?.category_id} alt="" className="rounded-xl" />
              <div><b className="break-words">{i.product?.name ?? 'Removed listing'}</b>{i.product && <span className="block text-slate">{rupiah(i.product.price)}</span>}{problem(i) && <span className="block text-sm text-danger">{problem(i)}</span>}</div>
              <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                {i.product && <><button type="button" className="btn !px-3" aria-label="One less" disabled={busy || i.quantity <= i.product.min_order} onClick={() => setQuantity(i, i.quantity - 1)}><Minus className="h-4 w-4" /></button><b className="min-w-6 text-center">{i.quantity}</b>
                  <button type="button" className="btn !px-3" aria-label="One more" disabled={busy || i.quantity >= i.product.stock} onClick={() => setQuantity(i, i.quantity + 1)}><Plus className="h-4 w-4" /></button></>}
                <button type="button" className="btn btn-text" disabled={busy} onClick={() => setQuantity(i, 0)}><Trash2 className="h-4 w-4" aria-hidden />Remove</button>
              </div>
            </div>
          ))}
          {id && (methods(list).length ? <>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field">How you’ll get it<select name={`method-${id}`} className="input">{methods(list).map((m) => <option key={m} value={m}>{m === 'pickup' ? 'Pickup' : 'Delivery'}</option>)}</select></label>
              <label className="field">Preferred day and time<input name={`time-${id}`} className="input" maxLength={120} placeholder="Saturday, 10:00" /></label>
            </div>
            <label className="field">Note to the seller<span className="hint">For delivery, share the full address in chat once the seller accepts.</span><textarea name={`note-${id}`} className="input min-h-[80px]" maxLength={600} /></label>
          </> : <p className="text-danger">These products can’t be combined: some are pickup only and some are delivery only. Remove one kind to continue.</p>)}
          {id && <p><b>Subtotal {rupiah(sum(list))}</b></p>}
        </fieldset>
      ))}
      <div className="panel grid gap-3"><h2>Total {rupiah(sum(items))}</h2>
        <p className="max-w-[68ch]">Each store gets its own request and can accept or reject it. Nothing is charged here: you pay each seller directly after they accept. Dragon Market doesn’t hold or guarantee payments.</p>
        {account?.full_name ? <button className="btn btn-gold justify-self-start" disabled={busy || blocked}>Send purchase request</button> : <Link className="btn btn-primary justify-self-start" to="/account">Add your name to continue</Link>}
      </div>
    </form>
  );
}
