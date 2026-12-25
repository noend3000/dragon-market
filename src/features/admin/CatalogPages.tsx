import { CATEGORY_ICONS, CategoryIcon } from '../../components/CategoryIcon';
import { useAction, useFeedback } from '../../components/feedback';
import { Load } from '../../components/ui';
import { useCategories, useSettings } from '../../hooks/queries';
import { addCategory, updateCategory, updateSettings } from '../../services/admin';
import type { Category } from '../../types';

const icons = Object.keys(CATEGORY_ICONS).map((k) => [k, k] as [string, string]);

export function AdminCategories() {
  const categories = useCategories();
  const { run, busy } = useAction();
  const { ask } = useFeedback();
  const save = (work: () => Promise<unknown>) => run(work, { ok: 'Saved', refresh: ['categories'] });
  const edit = async (c: Category) => { const a = await ask({ title: 'Edit category', confirm: 'Save', fields: [{ name: 'name', label: 'Name', required: true, value: c.name, max: 60 }, { name: 'icon', label: 'Icon', type: 'select', value: c.icon, options: icons }] }); if (a) await save(() => updateCategory(c.id, { name: a.name.trim(), icon: a.icon })); };
  const up = (list: Category[], n: number) => save(async () => { await updateCategory(list[n].id, { sort_order: list[n - 1].sort_order }); await updateCategory(list[n - 1].id, { sort_order: list[n].sort_order }); });
  return <Load query={categories}>{(list) => (
    <div className="grid gap-5">
      <div>{list.map((c, n) => <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2"><span className="flex items-center gap-2.5"><CategoryIcon name={c.icon} className="h-5 w-5 text-sky-deep" />{c.name}<span className="text-sm text-slate">{c.is_food ? 'Food' : 'General'}{!c.is_active && ', off'}</span></span>
        <span className="flex gap-2"><button className="btn" disabled={busy || !n} onClick={() => up(list, n)}>Move up</button><button className="btn" disabled={busy} onClick={() => edit(c)}>Edit</button><button className="btn" disabled={busy} onClick={() => save(() => updateCategory(c.id, { is_active: !c.is_active }))}>{c.is_active ? 'Turn off' : 'Turn on'}</button></span></div>)}</div>
      <form className="panel grid gap-4 sm:grid-cols-2" onSubmit={(e) => {
        e.preventDefault(); const form = e.currentTarget, d = new FormData(form), name = String(d.get('name')).trim();
        const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) + '-' + crypto.randomUUID().slice(0, 4);
        void save(() => addCategory({ id, name, icon: String(d.get('icon')), is_food: d.get('food') === 'on', sort_order: Math.max(0, ...list.map((c) => c.sort_order)) + 10 })).then((ok) => { if (ok) form.reset(); });
      }}><label className="field">New category<input name="name" className="input" required minLength={2} maxLength={60} /></label><label className="field">Icon<select name="icon" className="input">{icons.map(([v]) => <option key={v}>{v}</option>)}</select></label><label className="check"><input type="checkbox" name="food" />Food category, with allergens and other food fields</label><button className="btn btn-primary self-center justify-self-start" disabled={busy}>Add category</button></form>
    </div>)}</Load>;
}

export function AdminSettings() {
  const settings = useSettings();
  const { run, busy } = useAction();
  return <Load query={settings}>{(s) => <form className="panel grid gap-4" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); void run(() => updateSettings({ announcement: String(d.get('announcement')).trim(), orders_paused: d.get('paused') === 'on' }), { ok: 'Settings saved', refresh: ['settings'] }); }}>
    <label className="field">Announcement at the top of every page<input name="announcement" className="input" maxLength={300} defaultValue={s.announcement} /></label><label className="check"><input type="checkbox" name="paused" defaultChecked={s.orders_paused} />Pause new orders across the whole marketplace</label><button className="btn btn-primary justify-self-start" disabled={busy}>Save settings</button></form>}</Load>;
}
