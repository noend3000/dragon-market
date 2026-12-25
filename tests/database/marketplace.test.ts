import { beforeAll, describe, expect, it } from 'vitest';
import { createDatabase } from './helpers';

type Db = Awaited<ReturnType<typeof createDatabase>>;
let db: Db;
let seller: string, seller2: string, buyer: string, stranger: string, admin: string;
let food: string, toy: string;

const photo = (user: string) => [`${user}/photo-1.webp`];
const product = (over = {}) => ({
  category_id: 'toys-games', name: 'Wooden train', description: 'Handmade', price: 50000, stock: 3, min_order: 1,
  condition: 'new', allows_pickup: true, allows_delivery: true, location: 'Bandung', ...over,
});
const meal = (over = {}) => ({
  ingredients: 'Rice, egg', allergens: 'Egg, soy', dietary: ['halal'], preparation_time: '30 minutes',
  best_before: null, available_days: [0, 1, 2, 3, 4, 5, 6], ...over,
});
const save = (user: string, p: object, f: object | null = null, id: string | null = null, images = photo(user)) =>
  db.call<string>(user, 'save_product', id, p, f, images, true);
const store = async (user: string) => (await db.call(user, 'my_account')).store;
const order = async (user: string, as: string) => (await db.call(user, 'my_orders', as))[0];
const act = (user: string, id: string, action: string, text = '') => db.call(user, 'order_action', id, action, text);
const buy = async (user: string, items: [string, number][], owner: string, total: number, checkout = crypto.randomUUID()) => {
  for (const [id, n] of items) await db.call(user, 'set_cart_quantity', id, n);
  return db.call<string[]>(user, 'checkout', checkout, JSON.stringify([{ store_id: (await store(owner)).id, method: 'pickup' }]), total);
};

beforeAll(async () => {
  db = await createDatabase();
  seller = await db.signUp('dapur.naga@gmail.com', 'Sari');
  seller2 = await db.signUp('toko.dua@gmail.com', 'Andi');
  buyer = await db.signUp('budi@gmail.com', 'Budi');
  stranger = await db.signUp('citra@gmail.com', 'Citra');
  admin = await db.signUp('admin@gmail.com', 'Admin');
  await db.pg.query(`select private.grant_admin('admin@gmail.com', 'super_admin')`);
  food = await save(seller, product({ category_id: 'homemade-meals', name: 'Nasi goreng', price: 35000, stock: 5 }), meal());
  toy = await save(seller2, product());
});

describe('A. New user', () => {
  it('creates a profile, a store and a cart automatically', async () => {
    const me = await db.call(buyer, 'my_account');
    expect(me).toMatchObject({ full_name: 'Budi', email: 'budi@gmail.com', verified: true, admin_roles: [] });
    expect(me.store.name).toBe("Budi's store");
  });
  it('refuses addresses that are not Gmail', async () => {
    await expect(db.signUp('someone@yahoo.com', 'X')).rejects.toThrow(/@gmail\.com/);
    await expect(db.signUp('someone@gmail.com.evil.com', 'X')).rejects.toThrow(/@gmail\.com/);
  });
  it('refuses a second account for the same mailbox', async () => {
    await expect(db.signUp('Bu.di+shop@gmail.com', 'X')).rejects.toThrow(/already exists/);
  });
  it('blocks marketplace activity until the address is verified', async () => {
    const id = await db.signUp('unverified@gmail.com', 'New', false);
    await expect(db.call(id, 'set_cart_quantity', toy, 1)).rejects.toThrow(/not verified/);
  });
});

describe('B and C. Selling', () => {
  it('publishes food with its food details', async () => {
    const p = await db.call(null, 'get_product', food);
    expect(p).toMatchObject({ name: 'Nasi goreng', is_food: true, live: true });
    expect(p.food).toMatchObject({ allergens: 'Egg, soy', preparation_time: '30 minutes', dietary: ['halal'] });
  });
  it('requires allergens, a photo and the legal confirmation', async () => {
    const p = product({ category_id: 'snacks' });
    await expect(save(seller, p, meal({ allergens: ' ' }))).rejects.toThrow(/allergens/);
    await expect(save(seller, p, meal(), null, [])).rejects.toThrow(/photos/);
    await expect(db.call(seller, 'save_product', null, p, meal(), photo(seller), false)).rejects.toThrow(/allowed to sell/);
  });
  it('refuses photos from someone else’s folder', async () => {
    await expect(save(seller, product(), null, null, photo(buyer))).rejects.toThrow(/isn't yours/);
  });
  it('hides expired food from buyers but not from its seller', async () => {
    const id = await save(seller, product({ category_id: 'cakes-desserts', name: 'Old cake' }), meal());
    await db.pg.query(`update public.food_details set best_before = current_date - 3 where product_id = $1`, [id]);
    expect(await db.call(null, 'get_product', id)).toBeNull();
    expect((await db.call(null, 'search_products', 'Old cake')).total).toBe(0);
    expect((await db.call(seller, 'my_products')).find((x: any) => x.id === id).expired).toBe(true);
    await expect(db.call(buyer, 'set_cart_quantity', id, 1)).rejects.toThrow(/no longer available/);
  });
  it('edits a listing', async () => {
    await save(seller2, product({ name: 'Wooden train set' }), null, toy);
    expect((await db.call(null, 'get_product', toy)).name).toBe('Wooden train set');
  });
});

describe('Search', () => {
  it('filters by words, store name, category, price and diet', async () => {
    expect((await db.call(null, 'search_products', 'goreng')).items[0].id).toBe(food);
    expect((await db.call(null, 'search_products', "Andi's")).items[0].id).toBe(toy);
    expect((await db.call(null, 'search_products', '', null, true)).total).toBe(1);
    expect((await db.call(null, 'search_products', '', null, null, 40000)).items.map((x: any) => x.id)).toEqual([toy]);
    expect((await db.call(null, 'search_products', '', null, null, null, null, null, 'vegan')).total).toBe(0);
    expect((await db.call(null, 'search_products', '%')).total).toBe(0);
  });
});

describe('D and E. Buying with direct payment', () => {
  it('splits one cart into an order per seller, using database prices', async () => {
    await db.call(buyer, 'set_cart_quantity', food, 2);
    await db.call(buyer, 'set_cart_quantity', toy, 1);
    const groups = JSON.stringify([{ store_id: (await store(seller)).id, method: 'pickup' }, { store_id: (await store(seller2)).id, method: 'delivery' }]);
    await expect(db.call(buyer, 'checkout', crypto.randomUUID(), groups, 1)).rejects.toThrow(/price changed/);
    const key = crypto.randomUUID();
    const ids = await db.call<string[]>(buyer, 'checkout', key, groups, 120000);
    expect(ids).toHaveLength(2);
    expect((await db.call<string[]>(buyer, 'checkout', key, groups, 120000)).sort()).toEqual([...ids].sort()); // sent twice, created once
    expect(await db.call(buyer, 'get_cart')).toEqual([]);
    expect((await order(seller, 'seller')).total).toBe(70000);
  });
  it('walks through every step and lets each side do only its own', async () => {
    const { id } = await order(seller, 'seller');
    await expect(act(buyer, id, 'accept')).rejects.toThrow(/moved on/);
    await expect(act(stranger, id, 'accept')).rejects.toThrow(/not found/);
    await expect(act(seller, id, 'confirm_payment')).rejects.toThrow(/moved on/);
    await act(seller, id, 'accept');
    expect((await db.call(null, 'get_product', food)).stock).toBe(3);
    await act(seller, id, 'request_payment', 'Cash at pickup');
    expect((await order(buyer, 'buyer')).status).toBeDefined();
    await act(buyer, id, 'mark_paid', 'TX-1');
    expect((await order(seller, 'seller'))).toMatchObject({ status: 'awaiting_payment', payment_reference: 'TX-1' });
    await expect(db.call(buyer, 'submit_review', id, 5, 'Too early')).rejects.toThrow(/completed/);
    for (const step of ['confirm_payment', 'prepare', 'ready']) await act(seller, id, step);
    await act(buyer, id, 'receive');
    await act(seller, id, 'complete');
    const done = await order(seller, 'seller');
    expect(done.status).toBe('completed');
    expect(done.buyer_completed_at && done.seller_completed_at).toBeTruthy();
    expect((await db.call(seller, 'store_stats')).revenue).toBe(70000);
  });
  it('allows one review, by the buyer only', async () => {
    const { id } = await order(seller, 'seller');
    await expect(db.call(stranger, 'submit_review', id, 1, 'Fake')).rejects.toThrow(/your own orders/);
    await db.call(buyer, 'submit_review', id, 5, 'Delicious', JSON.stringify([{ product_id: food, rating: 4, body: 'Spicy' }]));
    await expect(db.call(buyer, 'submit_review', id, 5, 'Again')).rejects.toThrow(/already reviewed/);
    expect(await store(seller)).toMatchObject({ rating_avg: 5, rating_count: 1, completed_orders: 1 });
    expect((await db.call(null, 'list_reviews', null, food))[0].body).toBe('Spicy');
  });
  it('never oversells, and returns stock when an order is cancelled', async () => {
    const [a] = await buy(buyer, [[food, 3]], seller, 105000);
    const [b] = await buy(stranger, [[food, 3]], seller, 105000);
    await act(seller, a, 'accept');
    await expect(act(seller, b, 'accept')).rejects.toThrow(/Not enough stock/);
    await act(seller, a, 'cancel');
    expect((await db.call(null, 'get_product', food)).stock).toBe(3);
    await act(seller, b, 'reject', 'Sold out');
  });
  it('refuses more than the stock and buying from yourself', async () => {
    await expect(db.call(buyer, 'set_cart_quantity', food, 99)).rejects.toThrow(/Only 3/);
    await expect(db.call(seller, 'set_cart_quantity', food, 1)).rejects.toThrow(/your own store/);
  });
});

describe('Messaging', () => {
  it('works between two people, counts unread, and respects blocks', async () => {
    const c = await db.call<string>(buyer, 'open_conversation', seller);
    expect(await db.call(seller, 'open_conversation', buyer)).toBe(c);
    await db.call(buyer, 'send_message', c, 'Is it spicy?', food);
    expect((await db.call(seller, 'my_conversations'))[0]).toMatchObject({ unread: 1, last_body: 'Is it spicy?' });
    await db.call(seller, 'mark_conversation_read', c);
    expect((await db.call(seller, 'my_conversations'))[0].unread).toBe(0);
    await db.as(seller, `insert into public.blocks (blocked_id) values ($1)`, [buyer]);
    await expect(db.call(buyer, 'send_message', c, 'Hello?')).rejects.toThrow(/can't message/);
    await db.as(seller, `delete from public.blocks`);
  });
  it('limits how fast someone can send', async () => {
    const c = await db.call<string>(stranger, 'open_conversation', seller2);
    for (let i = 0; i < 30; i++) await db.call(stranger, 'send_message', c, 'hi');
    await expect(db.call(stranger, 'send_message', c, 'hi')).rejects.toThrow(/too often/);
  });
});

describe('F. Security', () => {
  it('stops people editing another seller’s listing', async () => {
    await expect(save(buyer, product({ name: 'Hacked' }), null, toy)).rejects.toThrow(/isn't yours/);
    await expect(db.as(buyer, `update public.products set price = 1 where id = $1`, [toy])).rejects.toThrow(/permission denied/);
    await db.as(buyer, `delete from public.products where id = $1`, [toy]);
    expect(await db.call(null, 'get_product', toy)).not.toBeNull();
  });
  it('stops people editing another profile or store, or their own ratings', async () => {
    expect(await db.as(buyer, `update public.profiles set city = 'x' where id = $1 returning id`, [seller])).toEqual([]);
    expect(await db.as(buyer, `update public.stores set name = 'Hacked' where owner_id = $1 returning id`, [seller])).toEqual([]);
    await expect(db.as(buyer, `update public.stores set rating_avg = 5 where owner_id = $1`, [buyer])).rejects.toThrow(/permission denied/);
    await expect(db.as(buyer, `update public.profiles set suspended_at = null where id = $1`, [buyer])).rejects.toThrow(/permission denied/);
  });
  it('keeps orders, carts, notifications and messages private', async () => {
    const outsider = await db.signUp('outsider@gmail.com', 'Out');
    for (const t of ['orders', 'order_items', 'order_events', 'messages', 'conversations', 'conversation_participants', 'cart_items', 'reports', 'admin_audit_log', 'admin_roles']) {
      expect(await db.as(outsider, `select * from public.${t}`), t).toEqual([]);
      await expect(db.as(null, `select * from public.${t}`), t).rejects.toThrow(/permission denied/);
    }
    expect(await db.as(outsider, `select * from public.notifications where user_id <> $1`, [outsider])).toEqual([]);
  });
  it('never exposes emails or private tables', async () => {
    await expect(db.as(buyer, `select * from private.gmail_identities`)).rejects.toThrow(/permission denied/);
    await expect(db.as(buyer, `select suspended_at from public.profiles`)).rejects.toThrow(/permission denied/);
    expect(JSON.stringify(await db.call(null, 'get_product', food))).not.toContain('@gmail.com');
  });
  it('stops direct writes to orders, reviews, messages and roles', async () => {
    for (const sql of [
      `update public.orders set status = 'paid'`,
      `insert into public.reviews (order_id, store_id, buyer_id, rating) values (gen_random_uuid(), gen_random_uuid(), auth.uid(), 5)`,
      `insert into public.messages (conversation_id, sender_id, body) values (gen_random_uuid(), auth.uid(), 'x')`,
      `insert into public.admin_roles (user_id, role) values (auth.uid(), 'super_admin')`,
      `select private.grant_admin('budi@gmail.com', 'super_admin')`,
      `select private.notify(auth.uid(), 'x', 'x', 'x', 'x')`,
    ]) await expect(db.as(buyer, sql), sql).rejects.toThrow(/permission denied/);
  });
  it('refuses every admin function to normal users', async () => {
    const id = crypto.randomUUID();
    for (const [fn, ...args] of [['admin_overview'], ['admin_list_users'], ['admin_list_products'], ['admin_list_reports'], ['admin_list_orders'],
      ['admin_set_suspended', id, true], ['admin_set_product_removed', id, true], ['admin_set_featured', id, true], ['admin_set_review_hidden', id, true], ['admin_close_report', id, 'resolved']] as [string, ...unknown[]][])
      await expect(db.call(buyer, fn, ...args), fn).rejects.toThrow(/permission/);
    await expect(db.as(buyer, `insert into public.categories (id, name) values ('x-x', 'Mine')`)).rejects.toThrow(/row-level security/);
  });
  it('limits uploads to your own folder', async () => {
    const put = (u: string, name: string) => db.as(u, `insert into storage.objects (bucket_id, name) values ('product-images', $1)`, [name]);
    await put(buyer, `${buyer}/a.webp`);
    await expect(put(buyer, `${seller}/a.webp`)).rejects.toThrow(/row-level security/);
  });
});

describe('Administration', () => {
  it('handles a food report, a removal and a suspension', async () => {
    await db.call(buyer, 'submit_report', 'product', food, 'Smelled wrong', true);
    const [r] = await db.call(admin, 'admin_list_reports');
    expect(r).toMatchObject({ is_food_safety: true, target: { label: 'Nasi goreng' } });
    await db.call(admin, 'admin_set_product_removed', food, true, 'Under review');
    expect(await db.call(null, 'get_product', food)).toBeNull();
    await db.call(admin, 'admin_close_report', r.id, 'resolved');
    await db.call(admin, 'admin_set_suspended', seller2, true, 'Test');
    expect(await db.call(null, 'get_product', toy)).toBeNull();
    await expect(save(seller2, product())).rejects.toThrow(/suspended/);
    expect((await db.as(admin, `select * from public.admin_audit_log`)).length).toBe(3);
  });
  it('keeps admin permissions separate', async () => {
    await db.pg.query(`select private.grant_admin('citra@gmail.com', 'support')`);
    expect(await db.call(stranger, 'admin_list_orders')).not.toEqual([]);
    await expect(db.call(stranger, 'admin_set_suspended', buyer, true)).rejects.toThrow(/permission/);
    await db.as(admin, `insert into public.categories (id, name) values ('plants', 'Plants')`);
    await db.as(admin, `update public.platform_settings set orders_paused = true`);
    await db.call(buyer, 'get_cart');
    await expect(db.call(buyer, 'checkout', crypto.randomUUID(), '[]', 0)).rejects.toThrow(/paused/);
  });
});
