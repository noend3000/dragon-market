-- Dragon Market: trusted server-side logic.
-- "security definer" functions run with owner rights, so each one checks the caller itself
-- and fixes search_path. Messages raised here are written for the person using the site.

create function private.is_active(p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p join auth.users u on u.id = p.id
    where p.id = p_user and p.suspended_at is null and u.email_confirmed_at is not null)
$$;

create function private.require_active() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in to continue.'; end if;
  if not private.is_active(auth.uid()) then
    raise exception 'This account can''t do that. It may be suspended or not verified yet.';
  end if;
  return auth.uid();
end $$;

create function private.has_admin(variadic p_roles text[] default '{}') returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active(auth.uid()) and exists (
    select 1 from public.admin_roles r
    where r.user_id = auth.uid() and (r.role = 'super_admin' or r.role::text = any (p_roles)))
$$;

create function private.require_admin(variadic p_roles text[] default '{}') returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_admin(variadic p_roles) then raise exception 'You don''t have permission to do that.'; end if;
  return auth.uid();
end $$;

create function private.owns_store(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.stores s where s.id = p_store and s.owner_id = auth.uid())
$$;

create function private.store_live(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.stores s join public.profiles p on p.id = s.owner_id
    where s.id = p_store and s.is_open and p.suspended_at is null)
$$;

create function private.user_suspended(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p_user and suspended_at is not null)
$$;

create function private.today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

create function private.food_expired(p_product uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.food_details f where f.product_id = p_product and f.best_before < private.today())
$$;

-- Can the public see this listing?
create function private.product_live(p public.products) returns boolean
language sql stable security definer set search_path = '' as $$
  select p.status = 'active' and p.removed_at is null
    and private.store_live(p.store_id) and not (p.is_food and private.food_expired(p.id))
$$;

create function private.product_visible(p_product uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.products p where p.id = p_product
    and (private.product_live(p) or private.owns_store(p.store_id) or private.has_admin('moderator', 'catalog')))
$$;

create function private.in_conversation(p_conversation uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_participants c
    where c.conversation_id = p_conversation and c.user_id = auth.uid())
$$;

create function private.owns_cart(p_cart uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.carts c where c.id = p_cart and c.user_id = auth.uid())
$$;

create function private.can_see_order(p_order uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders o where o.id = p_order
    and (o.buyer_id = auth.uid() or private.owns_store(o.store_id) or private.has_admin('support')))
$$;

create function private.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;

create function private.rate_limit(p_action text, p_max integer, p_window interval) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_action, 0));
  delete from private.rate_events where user_id = auth.uid() and action = p_action and created_at < clock_timestamp() - p_window;
  if (select count(*) from private.rate_events where user_id = auth.uid() and action = p_action) >= p_max then
    raise exception 'You''re doing that too often. Wait a little and try again.';
  end if;
  insert into private.rate_events (user_id, action) values (auth.uid(), p_action);
end $$;

create function private.notify(p_user uuid, p_type text, p_title text, p_body text, p_link text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title, body, link) values (p_user, p_type, p_title, left(p_body, 300), p_link)
$$;

create function private.audit(p_action text, p_target text, p_detail text default '') returns void
language sql security definer set search_path = '' as $$
  insert into public.admin_audit_log (admin_id, action, target, detail) values (auth.uid(), p_action, p_target, coalesce(p_detail, ''))
$$;

create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.profiles for each row execute function private.touch();
create trigger touch before update on public.stores for each row execute function private.touch();
create trigger touch before update on public.products for each row execute function private.touch();
create trigger touch before update on public.orders for each row execute function private.touch();
create trigger touch before update on public.platform_settings for each row execute function private.touch();

/* ---------- registration: Gmail only, one account per mailbox ---------- */

create function private.normalize_gmail(p_email text) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := lower(trim(coalesce(p_email, '')));
begin
  if v !~ '^[a-z0-9._+-]+@gmail\.com$' then
    raise exception 'Dragon Market accounts need an address ending in @gmail.com.';
  end if;
  -- Gmail ignores dots and anything after a plus sign.
  return replace(split_part(split_part(v, '@', 1), '+', 1), '.', '') || '@gmail.com';
end $$;

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_mail text := private.normalize_gmail(new.email);
  v_key text := substr(replace(new.id::text, '-', ''), 1, 12);
  v_name text := left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), 70);
begin
  if exists (select 1 from private.gmail_identities where normalized_email = v_mail) then
    raise exception 'An account already exists for this Gmail address.';
  end if;
  insert into private.gmail_identities values (new.id, v_mail);
  insert into public.profiles (id, full_name, username) values (new.id, v_name, 'user_' || v_key);
  insert into public.stores (owner_id, slug, name)
    values (new.id, 'store-' || v_key, case when v_name = '' then 'New store' else v_name || '''s store' end);
  insert into public.carts (user_id) values (new.id);
  perform private.notify(new.id, 'account', 'Welcome to Dragon Market', 'Finish your profile, then buy or open your store.', '/account');
  return new;
end $$;
create trigger dragon_market_new_user after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.handle_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update private.gmail_identities set normalized_email = private.normalize_gmail(new.email) where user_id = new.id;
  return new;
end $$;
create trigger dragon_market_email_change after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function private.handle_email_change();

-- Everything the site needs to know about the signed-in person.
create function public.my_account() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'full_name', p.full_name, 'username', p.username, 'avatar_path', p.avatar_path, 'city', p.city,
    'created_at', p.created_at, 'email', u.email, 'verified', u.email_confirmed_at is not null,
    'suspended', p.suspended_at is not null, 'store', to_jsonb(s),
    'admin_roles', coalesce((select jsonb_agg(r.role) from public.admin_roles r where r.user_id = p.id), '[]'))
  from public.profiles p join auth.users u on u.id = p.id join public.stores s on s.owner_id = p.id
  where p.id = auth.uid()
$$;

/* ---------- products ---------- */

-- Runs as the caller, so row level security still applies.
create function private.product_card(p public.products) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'price', p.price, 'condition', p.condition, 'stock', p.stock, 'min_order', p.min_order,
    'status', p.status, 'is_food', p.is_food, 'category_id', p.category_id, 'location', p.location,
    'allows_pickup', p.allows_pickup, 'allows_delivery', p.allows_delivery, 'is_featured', p.is_featured,
    'removed_at', p.removed_at, 'removed_reason', p.removed_reason, 'expired', p.is_food and private.food_expired(p.id),
    'live', private.product_live(p), 'created_at', p.created_at,
    'image', (select i.path from public.product_images i where i.product_id = p.id order by i.position limit 1),
    'preparation_time', f.preparation_time, 'preorder_date', f.preorder_date,
    'store', jsonb_build_object('id', s.id, 'name', s.name, 'slug', s.slug, 'owner_id', s.owner_id))
  from public.stores s left join public.food_details f on f.product_id = p.id where s.id = p.store_id
$$;

create function public.search_products(
  p_query text default '', p_category text default null, p_food boolean default null, p_min bigint default null,
  p_max bigint default null, p_condition text default null, p_dietary text default null, p_available boolean default true,
  p_featured boolean default false, p_store uuid default null, p_exclude uuid default null,
  p_sort text default 'newest', p_limit integer default 24, p_offset integer default 0
) returns jsonb
language sql stable set search_path = '' as $$
  with words as (
    select '%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat
    from regexp_split_to_table(left(trim(coalesce(p_query, '')), 100), '\s+') w where w <> ''
  ), hits as (
    select p as row, p.created_at, p.price, p.sold_count, p.id
    from public.products p join public.stores s on s.id = p.store_id
    where private.product_live(p)
      and (p_category is null or p.category_id = p_category)
      and (p_food is null or p.is_food = p_food)
      and (p_min is null or p.price >= p_min) and (p_max is null or p.price <= p_max)
      and (p_condition is null or p.condition::text = p_condition)
      and (not coalesce(p_available, false) or p.stock >= p.min_order)
      and (not coalesce(p_featured, false) or p.is_featured)
      and (p_store is null or p.store_id = p_store)
      and (p_exclude is null or p.id <> p_exclude)
      and (p_dietary is null or exists (select 1 from public.food_details f where f.product_id = p.id and f.dietary @> array[p_dietary]))
      and not exists (select 1 from words w where not (p.name ilike w.pat or p.description ilike w.pat or s.name ilike w.pat))
  ), page as (
    select h.*, row_number() over (order by
      case when p_sort = 'price_asc' then h.price end asc, case when p_sort = 'price_desc' then h.price end desc,
      case when p_sort = 'popular' then h.sold_count end desc, h.created_at desc, h.id) as n
    from hits h
    order by n limit least(greatest(p_limit, 1), 48) offset greatest(p_offset, 0)
  )
  select jsonb_build_object('total', (select count(*) from hits),
    'items', coalesce((select jsonb_agg(private.product_card(page.row) order by page.n) from page), '[]'))
$$;

create function public.get_product(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select private.product_card(p) || jsonb_build_object(
    'description', p.description, 'fulfilment_note', p.fulfilment_note, 'food', to_jsonb(f),
    'images', coalesce((select jsonb_agg(i.path order by i.position) from public.product_images i where i.product_id = p.id), '[]'),
    'seller', jsonb_build_object('rating_avg', s.rating_avg, 'rating_count', s.rating_count,
      'completed_orders', s.completed_orders, 'image_path', s.image_path))
  from public.products p join public.stores s on s.id = p.store_id left join public.food_details f on f.product_id = p.id
  where p.id = p_id
$$;

create function public.my_products() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(private.product_card(p) order by p.created_at desc), '[]')
  from public.products p where private.owns_store(p.store_id)
$$;

create function public.my_favorites() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(private.product_card(p) order by f.created_at desc), '[]')
  from public.favorites f join public.products p on p.id = f.product_id where f.user_id = auth.uid()
$$;

-- Creates or edits a listing, its food details and its photos in one transaction.
create function public.save_product(p_id uuid, p_product jsonb, p_food jsonb, p_images text[], p_confirmed boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_active();
  v_store uuid; v_id uuid := p_id; v_cat public.categories; v_path text; v_n integer := 0;
begin
  select id into v_store from public.stores where owner_id = v_user;
  if not coalesce(p_confirmed, false) then raise exception 'Confirm that you''re allowed to sell this.'; end if;
  select * into v_cat from public.categories where id = p_product ->> 'category_id';
  if v_cat.id is null then raise exception 'Choose a category.'; end if;
  if coalesce(cardinality(p_images), 0) not between 1 and 6 then raise exception 'Add between 1 and 6 photos.'; end if;
  foreach v_path in array p_images loop
    if v_path !~ ('^' || v_user::text || '/[A-Za-z0-9-]+\.(jpg|jpeg|png|webp)$') then raise exception 'One of the photos isn''t yours. Upload it again.'; end if;
  end loop;

  if v_id is null then
    if not v_cat.is_active then raise exception 'That category is closed. Choose another one.'; end if;
    perform private.rate_limit('create_product', 30, interval '1 hour');
    insert into public.products (store_id, category_id, name, description, price, location)
      values (v_store, v_cat.id, trim(p_product ->> 'name'), trim(p_product ->> 'description'), (p_product ->> 'price')::bigint, trim(p_product ->> 'location'))
      returning id into v_id;
  else
    perform 1 from public.products where id = v_id and store_id = v_store for update;
    if not found then raise exception 'That listing isn''t yours.'; end if;
  end if;

  update public.products set
    category_id = v_cat.id, is_food = v_cat.is_food,
    name = trim(p_product ->> 'name'), description = trim(p_product ->> 'description'),
    price = (p_product ->> 'price')::bigint, stock = (p_product ->> 'stock')::integer,
    min_order = coalesce((p_product ->> 'min_order')::integer, 1),
    condition = case when v_cat.is_food then 'new' else coalesce(p_product ->> 'condition', 'new') end::public.product_condition,
    allows_pickup = coalesce((p_product ->> 'allows_pickup')::boolean, false),
    allows_delivery = coalesce((p_product ->> 'allows_delivery')::boolean, false),
    fulfilment_note = trim(coalesce(p_product ->> 'fulfilment_note', '')), location = trim(p_product ->> 'location')
  where id = v_id;

  delete from public.food_details where product_id = v_id;
  if v_cat.is_food then
    if coalesce(trim(p_food ->> 'allergens'), '') = '' then raise exception 'List the allergens, or write "none known".'; end if;
    if (p_food ->> 'best_before')::date < private.today() then raise exception 'The best-before date has already passed.'; end if;
    insert into public.food_details values (
      v_id, trim(coalesce(p_food ->> 'ingredients', '')), trim(p_food ->> 'allergens'),
      coalesce((select array_agg(x) from jsonb_array_elements_text(p_food -> 'dietary') x), '{}'),
      trim(coalesce(p_food ->> 'storage_instructions', '')), (p_food ->> 'made_on')::date, (p_food ->> 'best_before')::date,
      trim(coalesce(p_food ->> 'preparation_time', '')), trim(coalesce(p_food ->> 'portion_size', '')), (p_food ->> 'servings')::integer,
      coalesce((p_food ->> 'made_to_order')::boolean, false), (p_food ->> 'preorder_date')::date, (p_food ->> 'order_cutoff')::time,
      coalesce((select array_agg(x::smallint) from jsonb_array_elements_text(p_food -> 'available_days') x), '{}'),
      trim(coalesce(p_food ->> 'pirt_number', '')), trim(coalesce(p_food ->> 'bpom_number', '')), trim(coalesce(p_food ->> 'halal_number', '')));
  end if;

  delete from public.product_images where product_id = v_id;
  foreach v_path in array p_images loop
    insert into public.product_images (product_id, path, position) values (v_id, v_path, v_n);
    v_n := v_n + 1;
  end loop;
  return v_id;
end $$;

create function public.set_product_status(p_id uuid, p_status public.product_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_active();
  update public.products set status = p_status where id = p_id and private.owns_store(store_id);
  if not found then raise exception 'That listing isn''t yours.'; end if;
end $$;

/* ---------- cart and checkout ---------- */

create function public.get_cart() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('product_id', i.product_id, 'quantity', i.quantity,
    'product', case when p.id is null then null else private.product_card(p) end) order by i.added_at), '[]')
  from public.carts c join public.cart_items i on i.cart_id = c.id left join public.products p on p.id = i.product_id
  where c.user_id = auth.uid()
$$;

-- p_quantity is the new total for that product; 0 removes it.
create function public.set_cart_quantity(p_product uuid, p_quantity integer) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_active(); v_cart uuid; v public.products;
begin
  select id into v_cart from public.carts where user_id = v_user;
  if p_quantity <= 0 then delete from public.cart_items where cart_id = v_cart and product_id = p_product; return; end if;
  select * into v from public.products where id = p_product;
  if v.id is null or not private.product_live(v) then raise exception 'That product is no longer available.'; end if;
  if private.owns_store(v.store_id) then raise exception 'You can''t buy from your own store.'; end if;
  if p_quantity > v.stock then raise exception 'Only % in stock.', v.stock; end if;
  if p_quantity < v.min_order then raise exception 'The minimum order is %.', v.min_order; end if;
  if (select count(*) from public.cart_items where cart_id = v_cart) >= 100 then raise exception 'Your cart is full.'; end if;
  insert into public.cart_items (cart_id, product_id, quantity) values (v_cart, p_product, p_quantity)
    on conflict (cart_id, product_id) do update set quantity = excluded.quantity;
end $$;

-- Turns the cart into one order per seller. Prices and stock come from the database.
-- p_expected_total is only compared, never used, so a price change can't surprise the buyer.
create function public.checkout(p_checkout_id uuid, p_groups jsonb, p_expected_total bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_active();
  v_cart uuid; v_group jsonb; v_store public.stores; v_order uuid; v_total bigint; v_sum bigint := 0;
  v_method public.fulfilment_method; r record; v_ids uuid[] := '{}'; v_name text;
begin
  perform pg_advisory_xact_lock(hashtextextended(v_user::text || 'checkout', 0));
  select array_agg(id) into v_ids from public.orders where buyer_id = v_user and checkout_id = p_checkout_id;
  if v_ids is not null then return to_jsonb(v_ids); end if; -- same request sent twice
  v_ids := '{}';
  if (select orders_paused from public.platform_settings) then raise exception 'New orders are paused right now. Try again later.'; end if;
  perform private.rate_limit('checkout', 10, interval '10 minutes');
  select id into v_cart from public.carts where user_id = v_user;
  select full_name into v_name from public.profiles where id = v_user;
  if coalesce(v_name, '') = '' then raise exception 'Add your name in My Account first.'; end if;
  if not exists (select 1 from public.cart_items where cart_id = v_cart) then raise exception 'Your cart is empty.'; end if;

  for v_group in select * from jsonb_array_elements(p_groups) loop
    select * into v_store from public.stores where id = (v_group ->> 'store_id')::uuid;
    if v_store.id is null then raise exception 'One of the stores is no longer available.'; end if;
    if v_store.owner_id = v_user then raise exception 'You can''t buy from your own store.'; end if;
    if private.is_blocked(v_user, v_store.owner_id) then raise exception 'You can''t order from %.', v_store.name; end if;
    v_method := (v_group ->> 'method')::public.fulfilment_method;
    v_total := 0; v_order := null;
    for r in select p as product, i.quantity from public.cart_items i join public.products p on p.id = i.product_id
      where i.cart_id = v_cart and p.store_id = v_store.id order by p.id for share of p
    loop
      if not private.product_live(r.product) then raise exception '% is no longer available.', (r.product).name; end if;
      if r.quantity > (r.product).stock then raise exception 'Only % left of %.', (r.product).stock, (r.product).name; end if;
      if r.quantity < (r.product).min_order then raise exception 'The minimum order for % is %.', (r.product).name, (r.product).min_order; end if;
      if (v_method = 'pickup' and not (r.product).allows_pickup) or (v_method = 'delivery' and not (r.product).allows_delivery) then
        raise exception '% isn''t offered for %.', (r.product).name, v_method; end if;
      v_total := v_total + (r.product).price * r.quantity;
      if v_order is null then
        insert into public.orders (checkout_id, buyer_id, store_id, method, preferred_time, buyer_note, total)
          values (p_checkout_id, v_user, v_store.id, v_method, left(coalesce(v_group ->> 'preferred_time', ''), 120), left(coalesce(v_group ->> 'note', ''), 600), 1)
          returning id into v_order;
      end if;
      insert into public.order_items (order_id, product_id, name, unit_price, quantity, image_path)
        values (v_order, (r.product).id, (r.product).name, (r.product).price, r.quantity,
          (select path from public.product_images where product_id = (r.product).id order by position limit 1));
    end loop;
    if v_order is null then raise exception 'Your cart changed. Check it and try again.'; end if;
    update public.orders set total = v_total where id = v_order;
    insert into public.order_events (order_id, status, actor_id) values (v_order, 'pending', v_user);
    perform private.notify(v_store.owner_id, 'order', 'New order request', v_name || ' sent you a request.', '/seller/orders');
    delete from public.cart_items i using public.products p where i.product_id = p.id and i.cart_id = v_cart and p.store_id = v_store.id;
    v_sum := v_sum + v_total; v_ids := v_ids || v_order;
  end loop;
  if exists (select 1 from public.cart_items where cart_id = v_cart) then raise exception 'Your cart changed. Check it and try again.'; end if;
  if v_sum is distinct from p_expected_total then raise exception 'A price changed. Check your cart and try again.'; end if;
  return to_jsonb(v_ids);
end $$;

/* ---------- orders ---------- */

-- The only way an order can change. Each step checks who is asking and what state the order is in.
create function public.order_action(p_order uuid, p_action text, p_text text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_active();
  o public.orders; v_store public.stores; v_seller boolean; v_buyer boolean; v_new public.order_status; r record;
  v_text text := trim(coalesce(p_text, '')); v_title text;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is not null then select * into v_store from public.stores where id = o.store_id; end if;
  v_seller := v_store.owner_id = v_user; v_buyer := o.buyer_id = v_user;
  if o.id is null or not (v_seller or v_buyer) then raise exception 'Order not found.'; end if;

  if v_seller and p_action = 'accept' and o.status = 'pending' then
    -- Lock the products so two orders can't take the same stock.
    for r in select i.product_id, i.name, i.quantity from public.order_items i where i.order_id = o.id order by i.product_id loop
      perform 1 from public.products where id = r.product_id for update;
      update public.products set stock = stock - r.quantity, sold_count = sold_count + r.quantity
        where id = r.product_id and stock >= r.quantity;
      if not found then raise exception 'Not enough stock for %.', r.name; end if;
    end loop;
    v_new := 'accepted';
  elsif v_seller and p_action = 'reject' and o.status = 'pending' then v_new := 'rejected'; o.close_reason := left(v_text, 300);
  elsif v_seller and p_action = 'request_payment' and o.status = 'accepted' then
    if v_text = '' then raise exception 'Tell the buyer how to pay you.'; end if;
    v_new := 'awaiting_payment'; o.payment_instructions := left(v_text, 600);
  elsif v_seller and p_action = 'confirm_payment' and o.status in ('accepted', 'awaiting_payment') then v_new := 'paid'; o.seller_paid_at := now();
  elsif v_seller and p_action = 'prepare' and o.status = 'paid' then v_new := 'preparing';
  elsif v_seller and p_action = 'ready' and o.status = 'preparing' then
    v_new := case when o.method = 'pickup' then 'ready_for_pickup' else 'out_for_delivery' end::public.order_status;
  elsif v_seller and p_action = 'complete' and o.status in ('ready_for_pickup', 'out_for_delivery') then v_new := 'completed'; o.seller_completed_at := now();
  elsif v_seller and p_action = 'complete' and o.status = 'completed' and o.seller_completed_at is null then
    update public.orders set seller_completed_at = now() where id = o.id; return;
  elsif v_seller and p_action = 'cancel' and o.status in ('accepted', 'awaiting_payment', 'paid', 'preparing') then
    update public.products p set stock = least(p.stock + i.quantity, 100000), sold_count = greatest(p.sold_count - i.quantity, 0)
      from public.order_items i where i.order_id = o.id and p.id = i.product_id;
    v_new := 'cancelled'; o.close_reason := left(v_text, 300);
  elsif v_buyer and p_action = 'cancel' and o.status = 'pending' then v_new := 'cancelled'; o.close_reason := left(v_text, 300);
  elsif v_buyer and p_action = 'mark_paid' and o.status in ('accepted', 'awaiting_payment') and o.buyer_paid_at is null then
    update public.orders set buyer_paid_at = now(), payment_reference = left(v_text, 120) where id = o.id;
    perform private.notify(v_store.owner_id, 'payment', 'A buyer says they paid', 'Order ' || o.order_no || '. Check that you received it before you confirm.', '/seller/orders');
    return;
  elsif v_buyer and p_action = 'receive' and o.status in ('ready_for_pickup', 'out_for_delivery') then v_new := 'completed'; o.buyer_completed_at := now();
  elsif v_buyer and p_action = 'receive' and o.status = 'completed' and o.buyer_completed_at is null then
    update public.orders set buyer_completed_at = now() where id = o.id; return;
  else raise exception 'This order has already moved on. Refresh to see where it is.';
  end if;

  update public.orders set status = v_new, close_reason = o.close_reason, payment_instructions = o.payment_instructions,
    seller_paid_at = o.seller_paid_at, buyer_completed_at = o.buyer_completed_at, seller_completed_at = o.seller_completed_at where id = o.id;
  insert into public.order_events (order_id, status, actor_id) values (o.id, v_new, v_user);
  if v_new = 'completed' then update public.stores set completed_orders = completed_orders + 1 where id = o.store_id; end if;
  v_title := case v_new when 'accepted' then 'Order accepted' when 'rejected' then 'Order rejected' when 'awaiting_payment' then 'Payment details are ready'
    when 'paid' then 'The seller confirmed your payment' when 'preparing' then 'Your order is being prepared' when 'ready_for_pickup' then 'Ready for pickup'
    when 'out_for_delivery' then 'Out for delivery' when 'completed' then 'Order completed' else 'Order cancelled' end;
  if v_seller then perform private.notify(o.buyer_id, 'order', v_title, v_store.name || ', order ' || o.order_no, '/orders');
  else perform private.notify(v_store.owner_id, 'order', v_title, 'Order ' || o.order_no || ' was updated by the buyer.', '/seller/orders'); end if;
end $$;

create function private.order_json(o public.orders) returns jsonb
language sql stable set search_path = '' as $$
  select to_jsonb(o) || jsonb_build_object(
    'items', (select jsonb_agg(to_jsonb(i) order by i.name) from public.order_items i where i.order_id = o.id),
    'events', (select jsonb_agg(jsonb_build_object('status', e.status, 'at', e.created_at) order by e.id) from public.order_events e where e.order_id = o.id),
    'buyer', (select jsonb_build_object('id', p.id, 'name', p.full_name, 'city', p.city) from public.profiles p where p.id = o.buyer_id),
    'store', (select jsonb_build_object('id', s.id, 'name', s.name, 'slug', s.slug, 'owner_id', s.owner_id) from public.stores s where s.id = o.store_id),
    'reviewed', exists (select 1 from public.reviews r where r.order_id = o.id and r.product_id is null))
$$;

create function public.my_orders(p_as text, p_limit integer default 20, p_offset integer default 0) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(private.order_json(o) order by o.created_at desc), '[]') from (
    select * from public.orders x
    where case when p_as = 'seller' then private.owns_store(x.store_id) else x.buyer_id = auth.uid() end
    order by x.created_at desc limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)) o
$$;

create function public.store_stats() returns jsonb
language sql stable set search_path = '' as $$
  with mine as (select o.* from public.orders o where private.owns_store(o.store_id)),
  paid as (select * from mine where status in ('paid', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'completed'))
  select jsonb_build_object(
    'pending', (select count(*) from mine where status = 'pending'),
    'completed', (select count(*) from mine where status = 'completed'),
    'on_sale', (select count(*) from public.products p where private.owns_store(p.store_id) and private.product_live(p) and p.stock > 0),
    'paid_orders', (select count(*) from paid), 'revenue', (select coalesce(sum(total), 0) from paid),
    'top', coalesce((select jsonb_agg(t) from (select i.name, sum(i.quantity) as quantity, sum(i.quantity * i.unit_price) as revenue
      from paid join public.order_items i on i.order_id = paid.id group by i.name order by 3 desc limit 8) t), '[]'))
$$;

/* ---------- messaging ---------- */

create function public.open_conversation(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_active(); v_key text; v_id uuid;
begin
  if p_user = v_me then raise exception 'You can''t message yourself.'; end if;
  if not private.is_active(p_user) then raise exception 'This person isn''t available.'; end if;
  v_key := least(v_me, p_user)::text || ':' || greatest(v_me, p_user)::text;
  select id into v_id from public.conversations where pair_key = v_key;
  if v_id is not null then return v_id; end if;
  if private.is_blocked(v_me, p_user) then raise exception 'You can''t message this person.'; end if;
  perform private.rate_limit('open_conversation', 20, interval '1 hour');
  insert into public.conversations (pair_key) values (v_key) on conflict (pair_key) do update set pair_key = excluded.pair_key returning id into v_id;
  insert into public.conversation_participants (conversation_id, user_id) values (v_id, v_me), (v_id, p_user) on conflict do nothing;
  return v_id;
end $$;

create function public.send_message(p_conversation uuid, p_body text, p_product uuid default null, p_order uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_active(); v_other uuid; v_link text := '/messages/' || p_conversation;
begin
  if not private.in_conversation(p_conversation) then raise exception 'Conversation not found.'; end if;
  if trim(coalesce(p_body, '')) = '' then raise exception 'Write a message first.'; end if;
  select user_id into v_other from public.conversation_participants where conversation_id = p_conversation and user_id <> v_me;
  if private.is_blocked(v_me, v_other) then raise exception 'You can''t message this person.'; end if;
  if p_order is not null and not private.can_see_order(p_order) then p_order := null; end if;
  if p_product is not null and not private.product_visible(p_product) then p_product := null; end if;
  perform private.rate_limit('send_message', 30, interval '1 minute');
  insert into public.messages (conversation_id, sender_id, body, product_id, order_id) values (p_conversation, v_me, trim(p_body), p_product, p_order);
  update public.conversations set last_message_at = now() where id = p_conversation;
  update public.conversation_participants set last_read_at = now() where conversation_id = p_conversation and user_id = v_me;
  if not exists (select 1 from public.notifications where user_id = v_other and link = v_link and read_at is null) then
    perform private.notify(v_other, 'message', 'New message', (select full_name from public.profiles where id = v_me) || ' wrote to you.', v_link);
  end if;
end $$;

create function public.mark_conversation_read(p_conversation uuid) returns void
language sql security definer set search_path = '' as $$
  update public.conversation_participants set last_read_at = now() where conversation_id = p_conversation and user_id = auth.uid();
  update public.notifications set read_at = now() where user_id = auth.uid() and link = '/messages/' || p_conversation and read_at is null;
$$;

create function public.my_conversations() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'last_message_at', c.last_message_at,
    'other', (select jsonb_build_object('id', p.id, 'name', p.full_name, 'avatar_path', p.avatar_path, 'store_name', s.name, 'store_slug', s.slug)
      from public.conversation_participants x join public.profiles p on p.id = x.user_id left join public.stores s on s.owner_id = p.id
      where x.conversation_id = c.id and x.user_id <> auth.uid()),
    'blocked', exists (select 1 from public.blocks b join public.conversation_participants x on x.user_id = b.blocked_id
      where b.blocker_id = auth.uid() and x.conversation_id = c.id),
    'last_body', (select m.body from public.messages m where m.conversation_id = c.id order by m.created_at desc limit 1),
    'unread', (select count(*) from public.messages m where m.conversation_id = c.id and m.sender_id <> auth.uid() and m.created_at > me.last_read_at)
  ) order by c.last_message_at desc), '[]')
  from public.conversations c join public.conversation_participants me on me.conversation_id = c.id and me.user_id = auth.uid()
  where exists (select 1 from public.messages m where m.conversation_id = c.id)
$$;

/* ---------- reviews and reports ---------- */

create function private.refresh_rating(p_store uuid) returns void
language sql security definer set search_path = '' as $$
  update public.stores s set (rating_avg, rating_count) = (
    select coalesce(round(avg(r.rating), 2), 0), count(*) from public.reviews r
    where r.store_id = p_store and r.product_id is null and r.hidden_at is null) where s.id = p_store
$$;

create function public.submit_review(p_order uuid, p_rating integer, p_body text, p_products jsonb default '[]') returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_active(); o public.orders; x jsonb;
begin
  select * into o from public.orders where id = p_order and buyer_id = v_me;
  if o.id is null then raise exception 'You can only review your own orders.'; end if;
  if o.status <> 'completed' then raise exception 'You can review an order once it''s completed.'; end if;
  if exists (select 1 from public.reviews where order_id = o.id and product_id is null) then raise exception 'You already reviewed this order.'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Choose 1 to 5 stars.'; end if;
  insert into public.reviews (order_id, store_id, buyer_id, rating, body) values (o.id, o.store_id, v_me, p_rating, left(trim(coalesce(p_body, '')), 2000));
  for x in select * from jsonb_array_elements(coalesce(p_products, '[]')) loop
    if not exists (select 1 from public.order_items where order_id = o.id and product_id = (x ->> 'product_id')::uuid) then
      raise exception 'You can only review products you bought.'; end if;
    insert into public.reviews (order_id, store_id, product_id, buyer_id, rating, body)
      values (o.id, o.store_id, (x ->> 'product_id')::uuid, v_me, (x ->> 'rating')::smallint, left(trim(coalesce(x ->> 'body', '')), 2000));
  end loop;
  perform private.refresh_rating(o.store_id);
  perform private.notify((select owner_id from public.stores where id = o.store_id), 'review', 'New review', p_rating || ' out of 5 stars', '/seller/reviews');
end $$;

create function public.list_reviews(p_store uuid default null, p_product uuid default null, p_limit integer default 20) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'rating', r.rating, 'body', r.body, 'created_at', r.created_at,
    'buyer_name', (select p.full_name from public.profiles p where p.id = r.buyer_id)) order by r.created_at desc), '[]')
  from (select * from public.reviews x where x.hidden_at is null
    and case when p_product is not null then x.product_id = p_product else x.store_id = p_store and x.product_id is null end
    order by x.created_at desc limit least(greatest(p_limit, 1), 100)) r
$$;

create function public.submit_report(p_type public.report_target, p_target uuid, p_reason text, p_food_safety boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_active(); v_ok boolean;
begin
  v_ok := case p_type
    when 'product' then private.product_visible(p_target)
    when 'user' then exists (select 1 from public.profiles where id = p_target)
    when 'review' then exists (select 1 from public.reviews where id = p_target)
    else exists (select 1 from public.messages m where m.id = p_target and private.in_conversation(m.conversation_id)) end;
  if not v_ok then raise exception 'There''s nothing to report here any more.'; end if;
  perform private.rate_limit('report', 10, interval '1 hour');
  insert into public.reports (reporter_id, target_type, target_id, reason, is_food_safety)
    values (v_me, p_type, p_target, trim(p_reason), coalesce(p_food_safety, false) and p_type = 'product');
end $$;

/* ---------- administration ---------- */

-- Run from the SQL editor only:  select private.grant_admin('you@gmail.com', 'super_admin');
create function private.grant_admin(p_email text, p_role public.admin_role) returns text
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  select id into v_user from auth.users where lower(email) = lower(p_email);
  if v_user is null then raise exception 'No account uses %. Sign in on the website first.', p_email; end if;
  insert into public.admin_roles (user_id, role) values (v_user, p_role) on conflict do nothing;
  return p_email || ' is now ' || p_role;
end $$;

create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin('moderator', 'catalog', 'support');
  return jsonb_build_object('users', (select count(*) from public.profiles), 'products', (select count(*) from public.products where removed_at is null),
    'orders', (select count(*) from public.orders), 'orders_week', (select count(*) from public.orders where created_at > now() - interval '7 days'),
    'open_reports', (select count(*) from public.reports where status = 'open'),
    'food_reports', (select count(*) from public.reports where status = 'open' and is_food_safety));
end $$;

create function public.admin_list_users(p_query text default '', p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin('moderator', 'support');
  return (select coalesce(jsonb_agg(t), '[]') from (
    select p.id, p.full_name, p.username, u.email, p.city, p.created_at, p.suspended_at, s.name as store_name, s.slug as store_slug, s.completed_orders
    from public.profiles p join auth.users u on u.id = p.id join public.stores s on s.owner_id = p.id
    where trim(coalesce(p_query, '')) = '' or strpos(lower(concat_ws(' ', p.full_name, p.username, u.email, s.name)), lower(trim(p_query))) > 0
    order by p.created_at desc limit 50 offset greatest(p_offset, 0)) t);
end $$;

create function public.admin_set_suspended(p_user uuid, p_suspended boolean, p_reason text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin('moderator');
  if exists (select 1 from public.admin_roles where user_id = p_user) then raise exception 'Remove this person''s admin role first.'; end if;
  update public.profiles set suspended_at = case when p_suspended then now() end where id = p_user;
  if not found then raise exception 'User not found.'; end if;
  perform private.audit(case when p_suspended then 'suspend_user' else 'restore_user' end, p_user::text, p_reason);
  perform private.notify(p_user, 'account', case when p_suspended then 'Your account was suspended' else 'Your account was restored' end, coalesce(p_reason, ''), '/account');
end $$;

create function public.admin_list_products(p_query text default '', p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin('moderator', 'catalog');
  return (select coalesce(jsonb_agg(private.product_card(p) order by p.created_at desc), '[]') from (
    select x.* from public.products x join public.stores s on s.id = x.store_id
    where trim(coalesce(p_query, '')) = '' or strpos(lower(x.name || ' ' || s.name), lower(trim(p_query))) > 0
    order by x.created_at desc limit 50 offset greatest(p_offset, 0)) y join public.products p on p.id = y.id);
end $$;

create function public.admin_set_product_removed(p_product uuid, p_removed boolean, p_reason text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v public.products;
begin
  perform private.require_admin('moderator');
  update public.products set removed_at = case when p_removed then now() end, removed_reason = case when p_removed then left(p_reason, 300) end
    where id = p_product returning * into v;
  if v.id is null then raise exception 'Listing not found.'; end if;
  perform private.audit(case when p_removed then 'remove_product' else 'restore_product' end, p_product::text, p_reason);
  perform private.notify((select owner_id from public.stores where id = v.store_id), 'account',
    case when p_removed then 'A listing was removed' else 'A listing was restored' end, v.name || coalesce('. ' || nullif(p_reason, ''), ''), '/seller/products');
end $$;

create function public.admin_set_featured(p_product uuid, p_featured boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin('catalog');
  update public.products set is_featured = p_featured where id = p_product;
  perform private.audit(case when p_featured then 'feature_product' else 'unfeature_product' end, p_product::text);
end $$;

create function public.admin_list_reports(p_status public.report_status default 'open') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin('moderator');
  return (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object(
    'reporter', (select full_name from public.profiles where id = r.reporter_id),
    -- Only the reported message itself is shown, never the rest of the conversation.
    'target', case r.target_type
      when 'product' then (select jsonb_build_object('label', p.name, 'link', '/product/' || p.id, 'closed', p.removed_at is not null) from public.products p where p.id = r.target_id)
      when 'user' then (select jsonb_build_object('label', p.full_name, 'user_id', p.id, 'closed', p.suspended_at is not null) from public.profiles p where p.id = r.target_id)
      when 'review' then (select jsonb_build_object('label', v.rating || ' stars: ' || v.body, 'user_id', v.buyer_id, 'closed', v.hidden_at is not null) from public.reviews v where v.id = r.target_id)
      else (select jsonb_build_object('label', m.body, 'user_id', m.sender_id) from public.messages m where m.id = r.target_id) end)
    order by r.is_food_safety desc, r.created_at), '[]')
    from (select * from public.reports where status = p_status order by created_at desc limit 100) r);
end $$;

create function public.admin_close_report(p_report uuid, p_status public.report_status, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin('moderator');
  update public.reports set status = p_status, resolution_note = coalesce(p_note, ''), resolved_by = auth.uid(), resolved_at = now() where id = p_report;
  perform private.audit('close_report', p_report::text, p_status::text);
end $$;

create function public.admin_set_review_hidden(p_review uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_store uuid;
begin
  perform private.require_admin('moderator');
  update public.reviews set hidden_at = case when p_hidden then now() end where id = p_review returning store_id into v_store;
  if v_store is null then raise exception 'Review not found.'; end if;
  perform private.refresh_rating(v_store);
  perform private.audit(case when p_hidden then 'hide_review' else 'show_review' end, p_review::text);
end $$;

create function public.admin_list_orders(p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin('support');
  return (select coalesce(jsonb_agg(private.order_json(o) order by o.created_at desc), '[]')
    from (select * from public.orders order by created_at desc limit 50 offset greatest(p_offset, 0)) y join public.orders o on o.id = y.id);
end $$;
