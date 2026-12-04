import type { ToolCategory } from '@convex/lib/domain';
import {
  Bike,
  Box,
  CookingPot,
  Hammer,
  PaintRoller,
  Ruler,
  Shovel,
  SprayCan,
  Toolbox,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';

/*
 * Tool icons. Lucide covers the common hand tools; the things it draws
 * poorly or not at all (drill, saw, ladder, tent, stove, stand mixer, hedge
 * trimmer, pressure washer, mower) are drawn here on the same 24px grid with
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
} satisfies Record<string, ReactNode>;

type GlyphName = keyof typeof GLYPHS;
type IconRef = { glyph: GlyphName } | { lucide: LucideIcon };

/** Specific names first; the first rule that matches the tool's name wins. */
const NAME_RULES: [RegExp, IconRef][] = [
  [/\bsaws?\b|chainsaw/, { glyph: 'saw' }],
  [/hedge|trimmer|strimmer/, { glyph: 'trimmer' }],
  [/mower/, { glyph: 'mower' }],
  [/pressure|jet ?wash|\bwasher\b/, { glyph: 'washer' }],
  [/stove|burner|camping cooker/, { glyph: 'stove' }],
  [/mixer|blender|food processor/, { glyph: 'mixer' }],
  [/\btent\b|gazebo/, { glyph: 'tent' }],
  [/ladder|step ?stool|stepladder/, { glyph: 'ladder' }],
  [/drill|\bdriver\b/, { glyph: 'drill' }],
  [/hammer|mallet/, { lucide: Hammer }],
  [/socket|spanner|wrench|ratchet/, { lucide: Wrench }],
  [/shovel|spade|trowel/, { lucide: Shovel }],
  [/paint|roller/, { lucide: PaintRoller }],
  [/\bbike\b|bicycle/, { lucide: Bike }],
  [/tape measure|\bmeasure\b|\blevel\b|ruler/, { lucide: Ruler }],
  [/\bpot\b|\bpan\b|\bwok\b|casserole/, { lucide: CookingPot }],
  [/vacuum|hoover|carpet|steam/, { lucide: SprayCan }],
  [/tool ?box|tool ?kit/, { lucide: Toolbox }],
];

const CATEGORY_ICON: Record<ToolCategory, IconRef> = {
  power_tools: { glyph: 'drill' },
  hand_tools: { lucide: Hammer },
  garden: { lucide: Shovel },
  kitchen: { lucide: CookingPot },
  camping: { glyph: 'tent' },
  cleaning: { lucide: SprayCan },
  ladders: { glyph: 'ladder' },
  other: { lucide: Box },
};

function iconFor(category: ToolCategory, name?: string): IconRef {
  const lower = name?.toLowerCase() ?? '';
  return (
    NAME_RULES.find(([pattern]) => pattern.test(lower))?.[1] ??
    CATEGORY_ICON[category]
  );
}

function Icon({
  icon,
  className,
  strokeWidth = 1.75,
}: {
  icon: IconRef;
  className: string;
  strokeWidth?: number;
}) {
  if ('lucide' in icon) {
    const Lucide = icon.lucide;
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
  return <Icon icon={iconFor(category)} className={className} />;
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
      icon={iconFor(category, name)}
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
        icon={iconFor(category, name)}
        className={isPhotoSize ? 'size-6' : 'size-5'}
      />
    </span>
  );
}
