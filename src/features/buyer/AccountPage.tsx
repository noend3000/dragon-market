import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction } from '../../components/feedback';
import { Avatar, Load, Page } from '../../components/ui';
import { supabase } from '../../integrations/supabase/client';
import { useFavorites } from '../../hooks/queries';
import { must } from '../../services/api';
import { dateTime } from '../../utils/format';
import { removeImages, uploadImage } from '../../utils/images';
import { useAuth } from '../auth/AuthProvider';
import { ProductGrid } from '../products/ProductCard';

export function AccountPage() {
  const { account, signOut } = useAuth();
  const favorites = useFavorites();
  const { run, busy } = useAction();
  const [photo, setPhoto] = useState<File | null>(null);
  if (!account) return null;
  const save = (form: HTMLFormElement) => run(async () => {
    const d = new FormData(form);
    const avatar_path = photo ? await uploadImage('profile-images', account.id, photo) : account.avatar_path;
    await must(supabase.from('profiles').update({ full_name: String(d.get('full_name')).trim(), username: String(d.get('username')).trim().toLowerCase(), city: String(d.get('city')).trim(), avatar_path }).eq('id', account.id));
    if (photo && account.avatar_path) await removeImages('profile-images', [account.avatar_path]);
    setPhoto(null);
  }, { ok: 'Profile saved', refresh: ['account'] });
  return (
    <Page title="My account" aside={<button className="btn" disabled={busy} onClick={() => run(signOut)}>Sign out</button>}>
      <form className="panel grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(e.currentTarget); }}>
        <div className="flex flex-wrap items-center gap-4"><Avatar name={account.full_name} path={account.avatar_path} size="h-20 w-20" />
          <label className="field">Profile picture<input type="file" accept="image/jpeg,image/png,image/webp" className="text-sm font-normal" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></label></div>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="field">Full name<input name="full_name" className="input" required maxLength={80} defaultValue={account.full_name} /></label>
          <label className="field">Username<input name="username" className="input" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" title="Letters, numbers and underscores" defaultValue={account.username} /></label>
          <label className="field">City or area<input name="city" className="input" maxLength={80} defaultValue={account.city} /></label>
        </div>
        <button className="btn btn-primary justify-self-start" disabled={busy}>Save profile</button>
        <p className="hint">Signed in as {account.email}. Other people never see this address. Member since {dateTime(account.created_at)}.</p>
      </form>
      <div className="flex flex-wrap gap-2"><Link className="btn" to="/orders">My orders</Link><Link className="btn" to="/seller">My store</Link><Link className="btn" to="/messages">Messages</Link>{account.admin_roles.length > 0 && <Link className="btn" to="/admin">Admin</Link>}</div>
      <h2>Saved products</h2>
      <Load query={favorites}>{(list) => list.length ? <ProductGrid items={list} /> : <p className="text-slate">Press the heart on a product to keep it here.</p>}</Load>
    </Page>
  );
}
