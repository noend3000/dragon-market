-- Dragon Market: Row Level Security, privileges, storage and realtime.
-- Supabase gives API roles broad rights by default, so take everything away first
-- and then grant back exactly what the website needs.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname in ('public') loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
alter table private.gmail_identities enable row level security;
alter table private.rate_events enable row level security;

-- Policies below call these helpers. The private schema itself is not reachable through the API.
grant usage on schema private to anon, authenticated;
grant execute on function
  private.is_active(uuid), private.has_admin(text[]), private.owns_store(uuid), private.store_live(uuid), private.user_suspended(uuid),
  private.today(), private.food_expired(uuid), private.product_live(public.products), private.product_visible(uuid),
  private.in_conversation(uuid), private.owns_cart(uuid), private.can_see_order(uuid),
  private.product_card(public.products), private.order_json(public.orders)
  to anon, authenticated;

/* ---------- public catalogue ---------- */
grant select on public.categories, public.stores, public.products, public.product_images, public.food_details, public.reviews, public.platform_settings to anon, authenticated;
-- suspended_at is not readable, and emails are not stored in this table at all.
grant select (id, full_name, username, avatar_path, city, created_at) on public.profiles to anon, authenticated;

create policy "profiles are public" on public.profiles for select using (true);
create policy "people edit their own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and private.is_active()) with check (id = (select auth.uid()));
grant update (full_name, username, avatar_path, city) on public.profiles to authenticated;

create policy "stores are public unless suspended" on public.stores for select
  using (not private.user_suspended(owner_id) or owner_id = (select auth.uid()) or private.has_admin('moderator', 'support', 'catalog'));
create policy "owners edit their own store" on public.stores for update to authenticated
  using (owner_id = (select auth.uid()) and private.is_active()) with check (owner_id = (select auth.uid()));
grant update (name, description, image_path, city, is_open) on public.stores to authenticated;

create policy "categories are public" on public.categories for select using (true);
create policy "catalog admins add categories" on public.categories for insert to authenticated with check (private.has_admin('catalog'));
create policy "catalog admins edit categories" on public.categories for update to authenticated using (private.has_admin('catalog')) with check (private.has_admin('catalog'));
grant insert, update on public.categories to authenticated;

create policy "live listings are public" on public.products for select
  using (private.product_live(products) or private.owns_store(store_id) or private.has_admin('moderator', 'catalog'));
create policy "sellers delete their own listings" on public.products for delete to authenticated
  using (private.owns_store(store_id) and private.is_active());
grant delete on public.products to authenticated; -- creating and editing go through save_product()
create policy "photos follow the listing" on public.product_images for select using (private.product_visible(product_id));
create policy "food details follow the listing" on public.food_details for select using (private.product_visible(product_id));

create policy "visible reviews are public" on public.reviews for select
  using (hidden_at is null or buyer_id = (select auth.uid()) or private.has_admin('moderator'));
create policy "settings are public" on public.platform_settings for select using (true);
create policy "super admins edit settings" on public.platform_settings for update to authenticated using (private.has_admin()) with check (private.has_admin());
grant update (announcement, orders_paused) on public.platform_settings to authenticated;

/* ---------- private to one person ---------- */
grant select, insert, delete on public.favorites, public.blocks to authenticated;
create policy "own favorites" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "add own favorites" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()) and private.is_active());
create policy "remove own favorites" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));
create policy "own blocks" on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "add own blocks" on public.blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "remove own blocks" on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));

grant select on public.carts, public.cart_items, public.notifications to authenticated;
create policy "own cart" on public.carts for select to authenticated using (user_id = (select auth.uid()));
create policy "own cart items" on public.cart_items for select to authenticated using (private.owns_cart(cart_id));
create policy "own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "mark own notifications read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update (read_at) on public.notifications to authenticated;

/* ---------- orders and messages: only the people involved ---------- */
grant select on public.orders, public.order_items, public.order_events to authenticated;
create policy "buyer, seller or support" on public.orders for select to authenticated
  using (buyer_id = (select auth.uid()) or private.owns_store(store_id) or private.has_admin('support'));
create policy "items follow the order" on public.order_items for select to authenticated using (private.can_see_order(order_id));
create policy "events follow the order" on public.order_events for select to authenticated using (private.can_see_order(order_id));

grant select on public.conversations, public.conversation_participants, public.messages to authenticated;
create policy "participants only" on public.conversations for select to authenticated using (private.in_conversation(id));
create policy "participants only" on public.conversation_participants for select to authenticated using (private.in_conversation(conversation_id));
create policy "participants only" on public.messages for select to authenticated using (private.in_conversation(conversation_id));

/* ---------- administration: read-only here, changes go through admin_* functions ---------- */
grant select on public.reports, public.admin_roles, public.admin_audit_log to authenticated;
create policy "own reports or moderators" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or private.has_admin('moderator'));
create policy "own roles or super admins" on public.admin_roles for select to authenticated using (user_id = (select auth.uid()) or private.has_admin());
create policy "super admins read the log" on public.admin_audit_log for select to authenticated using (private.has_admin());

/* ---------- callable functions ---------- */
grant execute on function
  public.search_products(text, text, boolean, bigint, bigint, text, text, boolean, boolean, uuid, uuid, text, integer, integer),
  public.get_product(uuid), public.list_reviews(uuid, uuid, integer) to anon, authenticated;
grant execute on function
  public.my_account(), public.my_products(), public.my_favorites(), public.save_product(uuid, jsonb, jsonb, text[], boolean),
  public.set_product_status(uuid, public.product_status), public.get_cart(), public.set_cart_quantity(uuid, integer),
  public.checkout(uuid, jsonb, bigint), public.order_action(uuid, text, text), public.my_orders(text, integer, integer), public.store_stats(),
  public.open_conversation(uuid), public.send_message(uuid, text, uuid, uuid), public.mark_conversation_read(uuid), public.my_conversations(),
  public.submit_review(uuid, integer, text, jsonb), public.submit_report(public.report_target, uuid, text, boolean),
  public.admin_overview(), public.admin_list_users(text, integer), public.admin_set_suspended(uuid, boolean, text),
  public.admin_list_products(text, integer), public.admin_set_product_removed(uuid, boolean, text), public.admin_set_featured(uuid, boolean),
  public.admin_list_reports(public.report_status), public.admin_close_report(uuid, public.report_status, text),
  public.admin_set_review_hidden(uuid, boolean), public.admin_list_orders(integer) to authenticated;

/* ---------- storage: 5 MB images, each person writes only to their own folder ---------- */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('profile-images', 'profile-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "dragon market upload to own folder" on storage.objects for insert to authenticated with check (
  bucket_id in ('product-images', 'profile-images') and (storage.foldername(name))[1] = (select auth.uid())::text and private.is_active());
create policy "dragon market read own files" on storage.objects for select to authenticated using (
  bucket_id in ('product-images', 'profile-images') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "dragon market delete own files" on storage.objects for delete to authenticated using (
  bucket_id in ('product-images', 'profile-images') and (storage.foldername(name))[1] = (select auth.uid())::text);

/* ---------- realtime ---------- */
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
end $$;
alter publication supabase_realtime add table public.messages, public.notifications, public.orders;
