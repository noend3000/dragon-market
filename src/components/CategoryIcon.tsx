import {
  BookOpen, Box, CakeSlice, Coffee, Croissant, CupSoda, Gamepad2, Gift, Lamp, Layers, Package, Popcorn, Recycle, Shirt, Smartphone, Snowflake, Soup, Utensils, Watch,
  type LucideIcon,
} from 'lucide-react';

/** Names an administrator can choose from when creating a category. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  soup: Soup, popcorn: Popcorn, cake: CakeSlice, croissant: Croissant, drink: CupSoda, coffee: Coffee, snowflake: Snowflake, package: Package, utensils: Utensils,
  box: Box, gamepad: Gamepad2, layers: Layers, smartphone: Smartphone, shirt: Shirt, book: BookOpen, lamp: Lamp, watch: Watch, recycle: Recycle, gift: Gift,
};
export function CategoryIcon({ name, className }: { name?: string; className?: string }) {
  const Icon = CATEGORY_ICONS[name ?? ''] ?? Package;
  return <Icon aria-hidden className={className} />;
}
