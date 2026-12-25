-- Starting categories. Administrators manage them on the website afterwards.
insert into public.categories (id, name, icon, is_food, sort_order) values
  ('homemade-meals', 'Homemade Meals', 'soup', true, 10), ('snacks', 'Snacks', 'popcorn', true, 20),
  ('cakes-desserts', 'Cakes & Desserts', 'cake', true, 30), ('bakery', 'Bakery', 'croissant', true, 40),
  ('drinks', 'Drinks', 'drink', true, 50), ('coffee-tea', 'Coffee & Tea', 'coffee', true, 60),
  ('frozen-food', 'Frozen Food', 'snowflake', true, 70), ('packaged-food', 'Packaged Food', 'package', true, 80),
  ('other-food', 'Other Food', 'utensils', true, 90),
  ('3d-printed', '3D Printed Products', 'box', false, 100), ('toys-games', 'Toys & Games', 'gamepad', false, 110),
  ('trading-cards', 'Trading Cards', 'layers', false, 120), ('electronics', 'Electronics', 'smartphone', false, 130),
  ('fashion', 'Fashion', 'shirt', false, 140), ('books-stationery', 'Books & Stationery', 'book', false, 150),
  ('home-lifestyle', 'Home & Lifestyle', 'lamp', false, 160), ('accessories', 'Accessories', 'watch', false, 170),
  ('second-hand', 'Second-Hand Products', 'recycle', false, 180), ('other-products', 'Other Products', 'gift', false, 190)
on conflict (id) do nothing;
