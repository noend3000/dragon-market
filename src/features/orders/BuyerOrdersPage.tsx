import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useAction, useFeedback, type AskField } from '../../components/feedback';
import { Empty, Load, Page } from '../../components/ui';
import { myOrders, orderAction, submitReview } from '../../services/buying';
import type { Order } from '../../types';
import { dateTime } from '../../utils/format';
import { useAuth } from '../auth/AuthProvider';
import { useContact } from '../messaging/useContact';
import { OrderCard } from './OrderCard';

const RATING: [string, string][] = [['5', '5 stars, excellent'], ['4', '4 stars, good'], ['3', '3 stars, okay'], ['2', '2 stars, poor'], ['1', '1 star, bad']];

export function BuyerOrdersPage() {
  const { userId } = useAuth();
  const [limit, setLimit] = useState(20);
  const orders = useQuery({ queryKey: ['orders', 'buyer', userId, limit], queryFn: () => myOrders('buyer', limit), placeholderData: keepPreviousData });
  const { run, busy } = useAction();
  const { ask } = useFeedback();
  const { contact } = useContact();
  const act = (o: Order, action: string, ok: string, text = '') => run(() => orderAction(o.id, action, text), { ok, refresh: ['orders'] });

  const cancel = async (o: Order) => { if (await ask({ title: 'Cancel this request?', body: 'The seller will see that you cancelled.', confirm: 'Cancel request' })) await act(o, 'cancel', 'Request cancelled'); };
  const paid = async (o: Order) => {
    const a = await ask({ title: 'Record your payment', body: 'This tells the seller you’ve paid. It doesn’t move money, and Dragon Market doesn’t verify it.', confirm: 'Tell the seller', fields: [{ name: 'ref', label: 'Transaction reference (optional)' }] });
    if (a) await act(o, 'mark_paid', 'The seller has been told', a.ref);
  };
  const review = async (o: Order) => {
    const products = [...new Map(o.items.filter((i) => i.product_id).map((i) => [i.product_id!, i])).values()];
    const fields: AskField[] = [{ name: 'rating', label: `Rate ${o.store?.name ?? 'the seller'}`, type: 'select', options: RATING }, { name: 'body', label: 'How was the seller?', type: 'textarea', required: true, max: 2000 },
      ...products.flatMap((i): AskField[] => [{ name: `r-${i.product_id}`, label: `Rate ${i.name}`, type: 'select', options: RATING }, { name: `b-${i.product_id}`, label: `About ${i.name} (optional)`, max: 500 }])];
    const a = await ask({ title: 'Write a review', body: 'Reviews are public and show your name.', confirm: 'Post review', fields });
    if (a) await run(() => submitReview(o.id, Number(a.rating), a.body, products.map((i) => ({ product_id: i.product_id!, rating: Number(a[`r-${i.product_id}`]), body: a[`b-${i.product_id}`] }))), { ok: 'Thanks for your review', refresh: ['orders', 'reviews', 'stores', 'products'] });
  };

  return (
    <Page title="My orders"><Load query={orders}>{(list) => list.length ? <>
      {list.map((o) => (
        <OrderCard key={o.id} order={o} who={o.store?.name ?? 'Store no longer available'}>
          {o.payment_instructions && <div className="rounded-xl bg-sky-soft p-4"><b>How to pay {o.store?.name}</b><p className="whitespace-pre-wrap break-words">{o.payment_instructions}</p></div>}
          {o.buyer_paid_at && <p className="text-sm">You recorded a payment on {dateTime(o.buyer_paid_at)}{o.payment_reference && `, reference ${o.payment_reference}`}. Dragon Market hasn’t verified it.</p>}
          <div className="flex flex-wrap gap-2">
            {o.status === 'pending' && <button className="btn" disabled={busy} onClick={() => cancel(o)}>Cancel request</button>}
            {(o.status === 'accepted' || o.status === 'awaiting_payment') && !o.buyer_paid_at && <button className="btn btn-primary" disabled={busy} onClick={() => paid(o)}>I’ve paid the seller</button>}
            {(['ready_for_pickup', 'out_for_delivery'].includes(o.status) || (o.status === 'completed' && !o.buyer_completed_at)) && <button className="btn btn-primary" disabled={busy} onClick={() => act(o, 'receive', 'Thanks for confirming')}>I received it</button>}
            {o.status === 'completed' && !o.reviewed && <button className="btn btn-primary" disabled={busy} onClick={() => review(o)}>Write a review</button>}
            {o.store && <button className="btn" onClick={() => contact(o.store!.owner_id, { order: o.id, label: `Order ${o.order_no}` })}>Message seller</button>}
          </div>
        </OrderCard>))}
      {list.length >= limit && limit < 100 && <button className="btn justify-self-center" onClick={() => setLimit(100)}>Show older orders</button>}
    </> : <Empty title="No orders yet" action={<Link className="btn btn-primary" to="/market">Browse the market</Link>}>When you send a purchase request, you can follow it here.</Empty>}</Load></Page>
  );
}
