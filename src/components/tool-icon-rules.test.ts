import { describe, expect, it } from 'vitest';

import { TOOL_CATEGORIES, type ToolCategory } from '@convex/lib/domain';

import { CATEGORY_ICON, iconKeyFor, type IconKey } from './tool-icon-rules';

const cases: [string, ToolCategory, IconKey][] = [
  ['Cordless drill (18V)', 'power_tools', { glyph: 'drill' }],
  ['Hammer drill', 'power_tools', { glyph: 'drill' }],
  ['Impact driver', 'power_tools', { glyph: 'drill' }],
  ['Circular saw', 'power_tools', { glyph: 'saw' }],
  ['Chainsaw', 'garden', { glyph: 'saw' }],
  ['Saw horse', 'other', { glyph: 'clamp' }],
  ['Angle grinder', 'power_tools', { glyph: 'grinder' }],
  ['Orbital sander', 'power_tools', { glyph: 'sander' }],
  ['Leaf blower', 'garden', { glyph: 'blower' }],
  ['Lawnmower', 'garden', { glyph: 'mower' }],
  ['Hedge trimmer', 'garden', { glyph: 'trimmer' }],
  ['Hedge shears', 'garden', { lucide: 'Scissors' }],
  ['Wheelbarrow', 'garden', { glyph: 'wheelbarrow' }],
  ['Sack truck', 'other', { glyph: 'handtruck' }],
  ['Kettle BBQ', 'camping', { glyph: 'grill' }],
  ['F-clamps (pair)', 'hand_tools', { glyph: 'clamp' }],
  ['Pressure washer', 'cleaning', { glyph: 'washer' }],
  ['Pressure cooker', 'kitchen', { lucide: 'CookingPot' }],
  ['Cast-iron casserole pot', 'kitchen', { lucide: 'CookingPot' }],
  ['Plant pots', 'garden', { lucide: 'Flower2' }],
  ['Coffee grinder', 'kitchen', { lucide: 'Coffee' }],
  ['Cement mixer', 'other', { lucide: 'HardHat' }],
  ['Stand mixer', 'kitchen', { glyph: 'mixer' }],
  ['Extension ladder (6 m)', 'ladders', { glyph: 'ladder' }],
  ['Extension reel', 'other', { lucide: 'Cable' }],
  ['Spirit level and tape measure', 'hand_tools', { lucide: 'Ruler' }],
  ['Socket set (40 pc)', 'hand_tools', { lucide: 'Wrench' }],
  ['Paint roller and tray set', 'other', { lucide: 'PaintRoller' }],
  ['Wallpaper steamer', 'other', { lucide: 'Wallpaper' }],
  ['Steam cleaner', 'cleaning', { lucide: 'SprayCan' }],
  ['Patio heater', 'garden', { lucide: 'Heater' }],
  ['Heat gun', 'power_tools', { lucide: 'Flame' }],
  ['Bike pump', 'other', { lucide: 'Bike' }],
  ['Garden hose', 'garden', { lucide: 'Droplets' }],
  ['Head torch', 'camping', { lucide: 'Flashlight' }],
  ['Two-person tent', 'camping', { glyph: 'tent' }],
  ['Inflatable kayak', 'camping', { lucide: 'Kayak' }],
  ['Baby car seat', 'other', { lucide: 'Baby' }],
  ['Projector and screen', 'other', { lucide: 'Projector' }],
];

describe('tool icons', () => {
  it.each(cases)('%s → its own icon', (name, category, expected) => {
    expect(iconKeyFor(category, name)).toEqual(expected);
  });

  it('falls back to the category icon when the name names nothing we draw', () => {
    for (const category of TOOL_CATEGORIES) {
      expect(iconKeyFor(category, 'Mystery gadget')).toEqual(
        CATEGORY_ICON[category],
      );
      expect(iconKeyFor(category)).toEqual(CATEGORY_ICON[category]);
    }
  });
});
