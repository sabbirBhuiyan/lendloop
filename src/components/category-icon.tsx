import type { ToolCategory } from '@convex/lib/domain';
import {
  Anvil,
  Armchair,
  Axe,
  Baby,
  Backpack,
  BatteryCharging,
  Bed,
  Bike,
  Binoculars,
  Box,
  BrickWall,
  Brush,
  Cable,
  CakeSlice,
  Camera,
  Car,
  Caravan,
  ChefHat,
  Coffee,
  CookingPot,
  Droplets,
  Dumbbell,
  Fan,
  Fence,
  FishingHook,
  Flame,
  Flashlight,
  Flower2,
  Gamepad2,
  Gauge,
  Hammer,
  HardHat,
  Heater,
  IceCreamCone,
  Kayak,
  Laptop,
  Lightbulb,
  Magnet,
  Mic,
  Microwave,
  Package,
  PaintBucket,
  Paintbrush,
  PaintRoller,
  Pickaxe,
  Popcorn,
  Printer,
  Projector,
  Radio,
  Refrigerator,
  Ruler,
  Sailboat,
  Sandwich,
  Scale,
  Scissors,
  Shirt,
  Shovel,
  Shrub,
  Snowflake,
  Soup,
  Speaker,
  SprayCan,
  Sprout,
  Telescope,
  Toolbox,
  Tractor,
  TreePine,
  Truck,
  Tv,
  Utensils,
  Volleyball,
  Wallpaper,
  WashingMachine,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';

import {
  iconKeyFor,
  type GlyphName,
  type IconKey,
  type LucideName,
} from './tool-icon-rules';

/*
 * Tool icons. Lucide covers the common hand tools; the things it draws
 * poorly or not at all (drill, saw, ladder, tent, stove, stand mixer, hedge
 * trimmer, pressure washer, mower, wheelbarrow, leaf blower, sander, grinder,
 * sack truck, barbecue, clamp) are drawn here on the same 24px grid with
 * the same round stroke, so the set reads as one family.
 */
const GLYPHS = {
  drill: (
    <>
      <path d="M5 4.5h9a2 2 0 0 1 2 2V9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z" />
      <path d="M16 6.2h2.4v3.1H16" />
      <path d="M18.4 7.75H22" />
      <path d="M7.2 11 6.5 18.5M11 11l-.7 7.5" />
      <rect x="4.2" y="18.5" width="8.4" height="3" rx="1" />
    </>
  ),
  saw: (
    <>
      <path
        d="M11.85 6.35L1.60 17.83L3.64 20.44L5.51 21.74L6.37 19.01L8.23 20.31L9.09 17.58L10.95 18.88L11.81 16.14L13.68 17.44L14.54 14.71L16.40 16.01L17.26 13.28"
        strokeLinejoin="miter"
        strokeMiterlimit="10"
      />
      <path d="M12.92 3.28L14.23 2.26A2.74 2.74 0 0 1 18.07 2.73L22.40 8.27A2.74 2.74 0 0 1 21.93 12.11L20.62 13.13A2.74 2.74 0 0 1 16.78 12.66L12.45 7.12A2.74 2.74 0 0 1 12.92 3.28Z" />
      <path d="M15.58 5.41L15.58 5.41A1.17 1.17 0 0 1 17.23 5.62L19.39 8.39A1.17 1.17 0 0 1 19.19 10.03L19.19 10.03A1.17 1.17 0 0 1 17.55 9.83L15.38 7.06A1.17 1.17 0 0 1 15.58 5.41Z" />
    </>
  ),
  ladder: (
    <>
      <path d="M7.5 2 5.5 22M16.5 2l2 20M7.1 6h9.8M6.6 11h10.8M6.1 16h11.8" />
    </>
  ),
  tent: (
    <>
      <path d="M3.5 20 12 4.5 20.5 20" />
      <path d="M2 20h20" />
      <path d="M9.4 20 12 14.2l2.6 5.8" />
    </>
  ),
  stove: (
    <>
      <path d="M12 2.6c.5 2 3.4 3.4 3.4 6.1a3.4 3.4 0 0 1-6.8 0c0-1.2.5-2.2 1.3-2.8.1 1.1.7 1.8 1.5 1.8-.4-1.8-.2-3.4.6-5.1z" />
      <path d="M5.5 14h13M8 14v-1.6M16 14v-1.6" />
      <rect x="4" y="16" width="16" height="5" rx="1.5" />
      <path d="M8 18.5h.01M11 18.5h5" />
    </>
  ),
  mixer: (
    <>
      <path d="M3 21h18" />
      <path d="M6.5 21V7.5" />
      <path d="M4.8 7.5V6a2.5 2.5 0 0 1 2.5-2.5H17a3 3 0 0 1 3 3v1z" />
      <path d="M15.5 7.5v3" />
      <path d="M10.5 12h10l-1.2 5A3 3 0 0 1 16.4 19h-2.8a3 3 0 0 1-2.9-2z" />
    </>
  ),
  trimmer: (
    <>
      <path d="M1.8 11h11.2v2.6H1.8z" />
      <path d="M3.8 11V9.4M6.4 11V9.4M9 11V9.4M11.6 11V9.4M3.8 13.6v1.6M6.4 13.6v1.6M9 13.6v1.6M11.6 13.6v1.6" />
      <rect x="13" y="9" width="6.2" height="6.6" rx="2" />
      <path d="M14.6 9c0-2.4 1.5-3.9 3.6-3.9 2.1 0 3.6 1.5 3.6 3.9v3.3" />
      <path d="M19.2 12.3h2.6" />
    </>
  ),
  washer: (
    <>
      <path d="M3.4 6.4 1.8 5.4M3.2 8.6H1.4M3.4 10.8 1.8 11.8" />
      <path d="M5 8.6h8" />
      <path d="M13 6.6h5.4a2 2 0 0 1 2 2v.1a2 2 0 0 1-2 2H13z" />
      <path d="M15 10.7 14 17.5h3l1.2-6.8" />
      <path d="M15.5 17.5c0 2.2 1.6 3.5 3.6 3.5 1.8 0 2.9-1 2.9-2.4" />
    </>
  ),
  mower: (
    <>
      <path d="M3 13.5h12.5l-1.2 4H4.2z" />
      <circle cx="6" cy="19.2" r="1.8" />
      <circle cx="13.5" cy="19.2" r="1.8" />
      <path d="M14.5 13.5 19 4.5h2.5" />
      <path d="M16.2 10h-2.4" />
    </>
  ),
  wheelbarrow: (
    <>
      <path d="M2.2 7.2h12.6l-2.4 6.3H5.6z" />
      <circle cx="5.6" cy="18.3" r="2.6" />
      <path d="M7.6 16.6 21.2 9.2" />
      <path d="M12.4 14 14 20.8" />
    </>
  ),
  blower: (
    <>
      <path d="M13 10a4 4 0 0 1 4-4h1.5a3 3 0 0 1 3 3v2.5a3 3 0 0 1-3 3H17a4 4 0 0 1-4-4z" />
      <path d="M16.6 6 18.4 3h2.4" />
      <path d="M13.3 9.4 4.2 13.8M14 12.8l-8.6 4.1" />
      <path d="M4.2 13.8l1.2 3.1" />
      <path d="M2.6 12.6 1.2 12M2.4 15.6H.9M3.2 18.6l-1.2.8" />
    </>
  ),
  sander: (
    <>
      <path d="M4 17h16a1 1 0 0 1 1 1v.6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V18a1 1 0 0 1 1-1z" />
      <path d="M6 17v-3.5a2.5 2.5 0 0 1 2.5-2.5h7a2.5 2.5 0 0 1 2.5 2.5V17" />
      <path d="M8.5 11c0-3 1.6-5 3.5-5s3.5 2 3.5 5" />
      <path d="M18 14h1.6a1.9 1.9 0 0 1 0 3.8" />
      <path d="M9 14.2h6" />
    </>
  ),
  grinder: (
    <>
      <path d="M10 8.5h8.5a3 3 0 0 1 3 3v0a3 3 0 0 1-3 3H10z" />
      <path d="M6.5 8.5H10v6H6.5A1.5 1.5 0 0 1 5 13v-3a1.5 1.5 0 0 1 1.5-1.5z" />
      <path d="M7 14.5v2.3M2.8 17.8h8.4" />
      <path d="M3.6 16.4a3.6 2.2 0 0 1 6.8 0" />
      <path d="M14 8.5V5" />
    </>
  ),
  handtruck: (
    <>
      <path d="M6.5 2.5h3.2" />
      <path d="M8.2 2.5 11.6 18.6h7.6" />
      <circle cx="9.6" cy="19.4" r="2.2" />
      <path d="M12.6 8.2l5-1 1.9 9-5 1z" />
    </>
  ),
  grill: (
    <>
      <path d="M4 11.5a8 6.5 0 0 1 16 0z" />
      <path d="M12 5V3" />
      <path d="M4.5 13.5h15a7.5 4.5 0 0 1-15 0z" />
      <path d="M8.2 17.4 6.4 21.6M15.8 17.4l1.8 4.2" />
    </>
  ),
  clamp: (
    <>
      <path d="M5.5 3v18" />
      <path d="M5.5 4h8.5v2.8" />
      <path d="M5.5 16h8.5" />
      <path d="M12.2 16v-6.2M10.4 9.8h3.6" />
      <path d="M12.2 16v4.4M10.2 20.4h4" />
    </>
  ),
} satisfies Record<GlyphName, ReactNode>;

const LUCIDE: Record<LucideName, LucideIcon> = {
  Anvil,
  Armchair,
  Axe,
  Baby,
  Backpack,
  BatteryCharging,
  Bed,
  Bike,
  Binoculars,
  Box,
  BrickWall,
  Brush,
  Cable,
  CakeSlice,
  Camera,
  Car,
  Caravan,
  ChefHat,
  Coffee,
  CookingPot,
  Droplets,
  Dumbbell,
  Fan,
  Fence,
  FishingHook,
  Flame,
  Flashlight,
  Flower2,
  Gamepad2,
  Gauge,
  Hammer,
  HardHat,
  Heater,
  IceCreamCone,
  Kayak,
  Laptop,
  Lightbulb,
  Magnet,
  Mic,
  Microwave,
  Package,
  PaintBucket,
  Paintbrush,
  PaintRoller,
  Pickaxe,
  Popcorn,
  Printer,
  Projector,
  Radio,
  Refrigerator,
  Ruler,
  Sailboat,
  Sandwich,
  Scale,
  Scissors,
  Shirt,
  Shovel,
  Shrub,
  Snowflake,
  Soup,
  Speaker,
  SprayCan,
  Sprout,
  Telescope,
  Toolbox,
  Tractor,
  TreePine,
  Truck,
  Tv,
  Utensils,
  Volleyball,
  Wallpaper,
  WashingMachine,
  Wrench,
  Zap,
};

function Icon({
  icon,
  className,
  strokeWidth = 1.75,
}: {
  icon: IconKey;
  className: string;
  strokeWidth?: number;
}) {
  if ('lucide' in icon) {
    const Lucide = LUCIDE[icon.lucide];
    return (
      <Lucide className={className} strokeWidth={strokeWidth} aria-hidden />
    );
  }
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
      focusable="false"
    >
      {GLYPHS[icon.glyph]}
    </svg>
  );
}

/** A category's icon alone, for filter tabs. */
export function CategoryGlyph({
  category,
  className = 'size-4',
}: {
  category: ToolCategory;
  className?: string;
}) {
  return <Icon icon={iconKeyFor(category)} className={className} />;
}

/** A tool's icon at any size and weight, for illustration (the 404 board). */
export function ToolGlyph({
  category,
  name,
  className,
  strokeWidth,
}: {
  category: ToolCategory;
  name?: string;
  className: string;
  strokeWidth?: number;
}) {
  return (
    <Icon
      icon={iconKeyFor(category, name)}
      className={className}
      strokeWidth={strokeWidth}
    />
  );
}

/**
 * The tool's own icon on a small paper tile at the start of a row: picked
 * from the tool's name when it names something we draw, otherwise its
 * category's icon. `isPhotoSize` matches a photo thumbnail (3rem), for rows
 * where some tools have photos and some don't, so the names line up.
 */
export function ToolIcon({
  category,
  name,
  isPhotoSize = false,
}: {
  category: ToolCategory;
  name?: string;
  isPhotoSize?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={
        isPhotoSize
          ? 'bg-paper-3 text-ink-2 grid size-12 shrink-0 place-items-center rounded-[var(--radius-card)]'
          : 'bg-paper-3 text-ink-2 grid size-9 shrink-0 place-items-center rounded-[var(--radius-pill)]'
      }
    >
      <Icon
        icon={iconKeyFor(category, name)}
        className={isPhotoSize ? 'size-6' : 'size-5'}
      />
    </span>
  );
}
