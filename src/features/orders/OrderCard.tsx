import type { ReactNode } from 'react';
import type { Order, OrderStatus } from '../../types';
import { ORDER_STATUS, dateTime, rupiah } from '../../utils/format';

export function OrderCard({ order: o, who, children }: { order: Order; who: string; children?: ReactNode }) {
  const steps: OrderStatus[] = ['pending', 'accepted', 'awaiting_payment', 'paid', 'preparing', o.method === 'pickup' ? 'ready_for_pickup' : 'out_for_delivery', 'completed'];
  const at = steps.indexOf(o.status);
  return (
    <article className="panel grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><h3>{who}</h3><span className="text-sm text-slate">Order {o.order_no}, {dateTime(o.created_at)}</span></div><span className="tag bg-gold-light">{ORDER_STATUS[o.status]}</span></div>
      {at >= 0 && <div aria-hidden className="flex gap-1">{steps.map((s, n) => <i key={s} className={`h-[7px] flex-1 rounded ${n <= at ? 'bg-gold' : 'bg-line'}`} />)}</div>}
      <div>{o.items.map((i) => <div key={i.id} className="flex justify-between gap-3"><span className="min-w-0 break-words">{i.quantity} × {i.name}</span><span>{rupiah(i.unit_price * i.quantity)}</span></div>)}
        <div className="flex justify-between font-bold"><span>Total</span><span>{rupiah(o.total)}</span></div></div>
      <p className="text-sm">{o.method === 'pickup' ? 'Pickup' : 'Delivery'}{o.preferred_time && `, ${o.preferred_time}`}{o.buyer_note && <span className="block break-words">Note: {o.buyer_note}</span>}{o.close_reason && <span className="block break-words">Reason: {o.close_reason}</span>}</p>
      {children}
      <details className="text-sm"><summary className="cursor-pointer py-1 text-slate">Order history</summary>{o.events.map((e, n) => <div key={n} className="flex justify-between gap-3 py-0.5"><span>{ORDER_STATUS[e.status]}</span><span className="text-slate">{dateTime(e.at)}</span></div>)}</details>
    </article>
  );
}
