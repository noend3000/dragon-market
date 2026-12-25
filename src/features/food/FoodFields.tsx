import type { FoodDetails } from '../../types';
import { DAYS, DIETARY } from '../../utils/format';

export const emptyFood: FoodDetails = {
  ingredients: '', allergens: '', dietary: [], storage_instructions: '', made_on: null, best_before: null, preparation_time: '', portion_size: '', servings: null,
  made_to_order: false, preorder_date: null, order_cutoff: null, available_days: [0, 1, 2, 3, 4, 5, 6], pirt_number: '', bpom_number: '', halal_number: '',
};
const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export function FoodFields({ value: f, onChange, section, legend }: { value: FoodDetails; onChange: (patch: Partial<FoodDetails>) => void; section: string; legend: string }) {
  const text = (k: 'preparation_time' | 'portion_size' | 'pirt_number' | 'bpom_number' | 'halal_number', label: string, placeholder = '') => <label className="field">{label}<input className="input" maxLength={60} placeholder={placeholder} value={f[k]} onChange={(e) => onChange({ [k]: e.target.value })} /></label>;
  const date = (k: 'made_on' | 'best_before' | 'preorder_date', label: string) => <label className="field">{label}<input type="date" className="input" value={f[k] ?? ''} onChange={(e) => onChange({ [k]: e.target.value || null })} /></label>;
  return <>
    <fieldset className={section}><legend className={legend}>Food details</legend>
      <label className="field">Allergens<span className="hint">Write “none known” if that’s the case.</span><input required maxLength={500} className="input" placeholder="Peanuts, egg, milk" value={f.allergens} onChange={(e) => onChange({ allergens: e.target.value })} /></label>
      <label className="field">Ingredients<textarea maxLength={2000} className="input min-h-[80px]" value={f.ingredients} onChange={(e) => onChange({ ingredients: e.target.value })} /></label>
      <div role="group" aria-label="Dietary claims" className="field">Dietary claims<span className="hint">Tick only what you can stand behind. Buyers see these as your claims, not as a certification.</span>
        <div className="flex flex-wrap gap-x-5">{Object.entries(DIETARY).map(([k, l]) => <label key={k} className="check"><input type="checkbox" checked={f.dietary.includes(k)} onChange={() => onChange({ dietary: toggle(f.dietary, k) })} />{l}</label>)}</div></div>
      <label className="field">Storage instructions<input maxLength={500} className="input" placeholder="Keep refrigerated, eat within 2 days" value={f.storage_instructions} onChange={(e) => onChange({ storage_instructions: e.target.value })} /></label>
      <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">{text('preparation_time', 'Preparation time', '45 minutes')}{date('made_on', 'Made on')}{date('best_before', 'Best before')}{date('preorder_date', 'Preorder for')}{text('portion_size', 'Portion size', '350 g')}
        <label className="field">Servings<input type="number" min={1} max={1000} className="input" value={f.servings ?? ''} onChange={(e) => onChange({ servings: e.target.value ? Number(e.target.value) : null })} /></label>
        <label className="field">Daily order cutoff<input type="time" className="input" value={f.order_cutoff?.slice(0, 5) ?? ''} onChange={(e) => onChange({ order_cutoff: e.target.value || null })} /></label></div>
      <p className="hint">After the best-before date, buyers can no longer see or order this listing.</p>
      <label className="check"><input type="checkbox" checked={f.made_to_order} onChange={(e) => onChange({ made_to_order: e.target.checked })} />Made to order</label>
      <div role="group" aria-label="Days available" className="field">Days available<div className="flex flex-wrap gap-x-5">{DAYS.map((d, n) => <label key={d} className="check"><input type="checkbox" checked={f.available_days.includes(n)} onChange={() => onChange({ available_days: toggle(f.available_days, n) })} />{d}</label>)}</div></div>
    </fieldset>
    <fieldset className={section}><legend className={legend}>Registrations, if you have them</legend><p className="text-slate">Entering a number doesn’t verify it, and buyers are told that.</p><div className="grid gap-4 sm:grid-cols-3">{text('pirt_number', 'PIRT')}{text('bpom_number', 'BPOM')}{text('halal_number', 'Halal certificate')}</div></fieldset>
  </>;
}
