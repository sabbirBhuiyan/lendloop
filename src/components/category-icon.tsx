import type { ToolCategory } from '@convex/lib/domain';
import {
  ChefHat,
  Construction,
  Drill,
  Hammer,
  Package,
  Sparkles,
  Sprout,
  Tent,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<ToolCategory, LucideIcon> = {
  power_tools: Drill,
  hand_tools: Hammer,
  garden: Sprout,
  kitchen: ChefHat,
  camping: Tent,
  cleaning: Sparkles,
  ladders: Construction,
  other: Package,
};

export function CategoryIcon({ category }: { category: ToolCategory }) {
  const Icon = ICONS[category];
  return (
    <span
      className="bg-brand-50 text-brand-700 grid size-9 shrink-0 place-items-center rounded-lg"
      aria-hidden
    >
      <Icon className="size-4.5" />
    </span>
  );
}
