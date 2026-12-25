import type { ReactNode } from 'react';
import type { FoodDetails } from '../../types';
import { DAYS, DIETARY, dateOnly } from '../../utils/format';

const unverified = <span className="block text-sm text-slate">Entered by the seller, not verified by Dragon Market.</span>;
export function foodFacts(f: FoodDetails, minOrder: number): [string, ReactNode][] {
  const now = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date());
  const cutoff = f.order_cutoff?.slice(0, 5);
  const rows: [string, ReactNode][] = [
    ['Allergens', <b>{f.allergens}</b>],
    ['Ingredients', f.ingredients || 'Not stated. Ask the seller.'],
    ['Dietary claims', f.dietary.length > 0 && <>{f.dietary.map((d) => <span key={d} className="tag mr-1.5">{DIETARY[d] ?? d}</span>)}<span className="block text-sm text-slate">Stated by the seller. This isn’t a certification.</span></>],
    ['Preparation time', f.preparation_time], ['Made on', f.made_on && dateOnly(f.made_on)], ['Best before', f.best_before && dateOnly(f.best_before)],
    ['Preorder for', f.preorder_date && dateOnly(f.preorder_date)],
    ['Order cutoff', cutoff && `${cutoff} Jakarta time${now > cutoff ? '. Passed for today, so agree on another day.' : ''}`],
    ['Available on', f.available_days.length < 7 && [...f.available_days].sort().map((d) => DAYS[d]).join(', ')],
    ['Portion', f.portion_size], ['Servings', f.servings], ['Minimum order', minOrder > 1 && minOrder], ['Storage', f.storage_instructions],
    ['PIRT number', f.pirt_number && <>{f.pirt_number}{unverified}</>], ['BPOM number', f.bpom_number && <>{f.bpom_number}{unverified}</>],
    ['Halal certificate', f.halal_number && <>{f.halal_number}{unverified}</>],
  ];
  return rows.filter(([, v]) => v);
}
