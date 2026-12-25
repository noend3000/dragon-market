import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useAction, useFeedback } from '../../components/feedback';
import { Empty, Load } from '../../components/ui';
import { myOrders, orderAction } from '../../services/buying';
import type { Order, OrderStatus } from '../../types';
import { dateTime } from '../../utils/format';
import { useAuth } from '../auth/AuthProvider';
import { useContact } from '../messaging/useContact';
import { OrderCard } from '../orders/OrderCard';

export function SellerOrders({ only }: { only?: OrderStatus }) {
  const { userId } = useAuth();
  const [limit, setLimit] = useState(20);
  const orders = useQuery({ queryKey: ['orders', 'seller', userId, limit], queryFn: () => myOrders('seller', limit), placeholderData: keepPreviousData });
  const { run, busy } = useAction();
  const { ask } = useFeedback();
  const { contact } = useContact();
  const act = (o: Order, action: string, ok: string, text = '') => run(() => orderAction(o.id, action, text), { ok, refresh: ['orders', 'store-stats', 'products', 'stores'] });
  const reject = async (o: Order) => { const a = await ask({ title: 'Reject this request?', confirm: 'Reject request', fields: [{ name: 'why', label: 'Reason for the buyer (optional)', max: 300 }] }); if (a) await act(o, 'reject', 'Request rejected', a.why); };
  const payment = async (o: Order) => {
    const previous = orders.data?.find((x) => x.payment_instructions)?.payment_instructions;
    const a = await ask({ title: 'How should the buyer pay you?', body: 'Only this buyer sees it. For example cash at pickup, or your bank or e-wallet details.', confirm: 'Send to buyer', fields: [{ name: 'how', label: 'Payment instructions', type: 'textarea', required: true, max: 600, value: previous }] });
    if (a) await act(o, 'request_payment', 'The buyer can see how to pay', a.how);
  };
  const paid = async (o: Order) => { if (await ask({ title: 'Did the money arrive?', body: 'Check your own account or cash first. This records your word only: Dragon Market doesn’t verify payments.', confirm: 'Yes, I received it' })) await act(o, 'confirm_payment', 'Payment recorded'); };
  const cancel = async (o: Order) => { const a = await ask({ title: 'Cancel this order?', body: 'The items go back into stock. If the buyer already paid, you need to refund them yourself.', confirm: 'Cancel order', fields: [{ name: 'why', label: 'Reason for the buyer', max: 300 }] }); if (a) await act(o, 'cancel', 'Order cancelled', a.why); };

  return <Load query={orders}>{(all) => { const list = only ? all.filter((o) => o.status === only) : all; return list.length ? <div className="grid gap-4">
    {list.map((o) => (
      <OrderCard key={o.id} order={o} who={`${o.buyer?.name || 'Buyer'}${o.buyer?.city ? `, ${o.buyer.city}` : ''}`}>
        {o.buyer_paid_at && <p className="break-words">The buyer says they paid on {dateTime(o.buyer_paid_at)}{o.payment_reference && <>, reference <b>{o.payment_reference}</b></>}. Check your own account before you confirm.</p>}
        <div className="flex flex-wrap gap-2">
          {o.status === 'pending' && <><button className="btn btn-primary" disabled={busy} onClick={() => act(o, 'accept', 'Accepted. Stock updated.')}>Accept</button><button className="btn" disabled={busy} onClick={() => reject(o)}>Reject</button></>}
          {o.status === 'accepted' && <button className="btn btn-primary" disabled={busy} onClick={() => payment(o)}>Ask for payment</button>}
          {(o.status === 'awaiting_payment' || o.status === 'accepted') && <button className={`btn ${o.status === 'accepted' ? '' : 'btn-primary'}`} disabled={busy} onClick={() => paid(o)}>Payment received</button>}
          {o.status === 'paid' && <button className="btn btn-primary" disabled={busy} onClick={() => act(o, 'prepare', 'The buyer has been told')}>Start preparing</button>}
          {o.status === 'preparing' && <button className="btn btn-primary" disabled={busy} onClick={() => act(o, 'ready', 'The buyer has been told')}>{o.method === 'pickup' ? 'Ready for pickup' : 'Out for delivery'}</button>}
          {(['ready_for_pickup', 'out_for_delivery'].includes(o.status) || (o.status === 'completed' && !o.seller_completed_at)) && <button className="btn btn-primary" disabled={busy} onClick={() => act(o, 'complete', 'Order completed')}>Confirm handover</button>}
          {['accepted', 'awaiting_payment', 'paid', 'preparing'].includes(o.status) && <button className="btn" disabled={busy} onClick={() => cancel(o)}>Cancel order</button>}
          <button className="btn" onClick={() => contact(o.buyer_id, { order: o.id, label: `Order ${o.order_no}` })}>Message buyer</button>
        </div>
      </OrderCard>))}
    {all.length >= limit && limit < 100 && <button className="btn justify-self-center" onClick={() => setLimit(100)}>Show older orders</button>}
  </div> : <Empty title="No orders here yet">Requests from buyers show up here.</Empty>; }}</Load>;
}
