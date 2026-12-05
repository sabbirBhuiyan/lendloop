import type { ToolCategory } from '@convex/lib/domain';

export type GlyphName =
  | 'drill'
  | 'saw'
  | 'ladder'
  | 'tent'
  | 'stove'
  | 'mixer'
  | 'trimmer'
  | 'washer'
  | 'mower'
  | 'wheelbarrow'
  | 'blower'
  | 'sander'
  | 'grinder'
  | 'handtruck'
  | 'grill'
  | 'clamp';

export type LucideName =
  | 'Anvil'
  | 'Armchair'
  | 'Axe'
  | 'Baby'
  | 'Backpack'
  | 'BatteryCharging'
  | 'Bed'
  | 'Bike'
  | 'Binoculars'
  | 'Box'
  | 'BrickWall'
  | 'Brush'
  | 'Cable'
  | 'CakeSlice'
  | 'Camera'
  | 'Car'
  | 'Caravan'
  | 'ChefHat'
  | 'Coffee'
  | 'CookingPot'
  | 'Droplets'
  | 'Dumbbell'
  | 'Fan'
  | 'Fence'
  | 'FishingHook'
  | 'Flame'
  | 'Flashlight'
  | 'Flower2'
  | 'Gamepad2'
  | 'Gauge'
  | 'Hammer'
  | 'HardHat'
  | 'Heater'
  | 'IceCreamCone'
  | 'Kayak'
  | 'Laptop'
  | 'Lightbulb'
  | 'Magnet'
  | 'Mic'
  | 'Microwave'
  | 'Package'
  | 'PaintBucket'
  | 'Paintbrush'
  | 'PaintRoller'
  | 'Pickaxe'
  | 'Popcorn'
  | 'Printer'
  | 'Projector'
  | 'Radio'
  | 'Refrigerator'
  | 'Ruler'
  | 'Sailboat'
  | 'Sandwich'
  | 'Scale'
  | 'Scissors'
  | 'Shirt'
  | 'Shovel'
  | 'Shrub'
  | 'Snowflake'
  | 'Soup'
  | 'Speaker'
  | 'SprayCan'
  | 'Sprout'
  | 'Telescope'
  | 'Toolbox'
  | 'Tractor'
  | 'TreePine'
  | 'Truck'
  | 'Tv'
  | 'Utensils'
  | 'Volleyball'
  | 'Wallpaper'
  | 'WashingMachine'
  | 'Wrench'
  | 'Zap';

export type IconKey = { glyph: GlyphName } | { lucide: LucideName };

const g = (glyph: GlyphName): IconKey => ({ glyph });
const l = (lucide: LucideName): IconKey => ({ lucide });

/**
 * Matched against the lower-cased name with punctuation turned to spaces.
 * Order matters: the first match wins, so a specific name ("coffee grinder",
 * "hammer drill", "pressure cooker") sits above the general word it contains.
 */
export const NAME_RULES: readonly (readonly [RegExp, IconKey])[] = [
  // Kitchen, ahead of the tools that share a word.
  [/coffee|espresso|cafetiere/, l('Coffee')],
  [/\bplant(er)?s?\b|plant pot|flower|greenhouse|propagator/, l('Flower2')],
  [
    /\b(pressure|slow|rice|multi) cooker|instant pot|air ?fryer|\bfryer\b|\bpots?\b|\bpans?\b|\bwoks?\b|casserole|dutch oven|paella|fondue|tagine|crock ?pot/,
    l('CookingPot'),
  ],
  [/heater|radiator/, l('Heater')],
  [
    /fire ?pit|brazier|chiminea|blow ?torch|heat gun|solder|glue gun|weld/,
    l('Flame'),
  ],
  [
    /pizza oven|\bbbq\b|barbe(c|que)ue|barbeque|\bgrill\b|griddle|\bsmoker\b|plancha/,
    g('grill'),
  ],
  [/cement|concrete|mortar|plaster|hard ?hat|safety/, l('HardHat')],
  [/\bmixers?\b|blender|food processor|whisk/, g('mixer')],
  [/sandwich|toastie|panini|waffle|crepe/, l('Sandwich')],
  [/microwave|\bovens?\b|toaster/, l('Microwave')],
  [/\bcake|baking|bread maker|cupcake|muffin|piping/, l('CakeSlice')],
  [/ice cream|slush|frozen yog/, l('IceCreamCone')],
  [/pasta|dehydrator|sous vide|mandoline/, l('ChefHat')],
  [/juicer|juice|soup|smoothie/, l('Soup')],
  [/popcorn|candy floss|cotton candy/, l('Popcorn')],
  [/cutlery|crockery|plates|tableware|glasses|chafing|serving/, l('Utensils')],
  [/fridge|freezer|wine cooler/, l('Refrigerator')],
  [/cool ?box|\bcooler\b|ice ?box|ice maker/, l('Snowflake')],
  [/\bstoves?\b|burner|\bhob\b|camping cooker|gas cooker/, g('stove')],

  // Power tools and workshop.
  [/clamps?\b|\bvi[cs]es?\b|work ?bench|saw ?horse|workmate/, g('clamp')],
  [/\bsaws?\b|chainsaw|jigsaw|hacksaw|tile cutter/, g('saw')],
  [
    /hedge (trimmer|cutter)|trimmers?\b|strimmer|weed ?(eater|whacker)|brush ?cutter|\bedger\b/,
    g('trimmer'),
  ],
  [/mowers?\b|ride ?on/, g('mower')],
  [/blower|leaf (vac|vacuum)|\bblow vac/, g('blower')],
  [/sanders?\b|sanding|polisher|buffer|\bplaner\b/, g('sander')],
  [
    /grinders?\b|cut ?off tool|multi ?tool|dremel|rotary tool|oscillating/,
    g('grinder'),
  ],
  [/drills?\b|\bdrivers?\b|screw ?gun|\bsds\b|auger|impact/, g('drill')],
  [/generator|inverter|power station/, l('Zap')],
  [
    /jump (starter|leads|pack)|booster|battery|power ?bank|charger/,
    l('BatteryCharging'),
  ],
  [
    /extension (lead|cord|cable|reel)|cable reel|\bcables?\b|power strip/,
    l('Cable'),
  ],
  [/car jack|trolley jack|\bjack\b|axle stand|car ramps?|creeper/, l('Car')],
  [
    /compressor|inflator|tyre pump|tire pump|multimeter|tester|moisture meter|\bgauge\b/,
    l('Gauge'),
  ],
  [/humidifier|air purifier|air ?con|\bfans?\b/, l('Fan')],
  [/pressure washer|power washer|jet ?wash|\bwasher\b/, g('washer')],
  [/washing machine|dryer/, l('WashingMachine')],
  [/wallpaper|stripper|scraper|decorating/, l('Wallpaper')],
  [/paint ?sprayer|spray ?gun|airless|paint gun/, l('PaintBucket')],
  [/roller|paint tray/, l('PaintRoller')],
  [/paint|varnish|\bstains?\b/, l('Paintbrush')],
  [
    /vacuum|hoover|\bvac\b|carpet|upholster|steam|wet and dry|shampooer|\bmop\b|scrubber|cleaner/,
    l('SprayCan'),
  ],
  [/broom|brush|dustpan|sweeper|squeegee/, l('Brush')],
  [/ladders?\b|step ?stool|scaffold|trestle|platform|hop ?up/, g('ladder')],

  // Hand tools.
  [/pick ?axe|mattock|\bpick\b/, l('Pickaxe')],
  [/\baxes?\b|hatchet|\bmaul\b|log splitter|machete/, l('Axe')],
  [
    /hammer|mallet|sledge|nail ?gun|nailer|staple ?gun|stapler|rivet|crowbar|pry ?bar/,
    l('Hammer'),
  ],
  [/tool ?(box|kit|bag|chest|set)/, l('Toolbox')],
  [
    /socket|spanner|wrench|ratchet|torque|pliers|screwdriver|allen key|hex key|pipe|plumb|bolt cutter/,
    l('Wrench'),
  ],
  [/anvil/, l('Anvil')],
  [
    /measur|\blevels?\b|laser|ruler|stud ?finder|\bsquare\b|calipers?|detector/,
    l('Ruler'),
  ],
  [/magnet/, l('Magnet')],
  [/\bbikes?\b|bicycle|\bcycles?\b|\bbmx\b|scooter|helmet/, l('Bike')],
  [
    /scissors|shears|secateurs|pruners?|loppers?|clippers|snips|cutters?\b/,
    l('Scissors'),
  ],

  // Garden.
  [/barrow|garden cart/, g('wheelbarrow')],
  [
    /shovels?\b|spade|trowel|post ?hole|digger|dibber|bulb planter/,
    l('Shovel'),
  ],
  [/tiller|rotavator|tractor/, l('Tractor')],
  [
    /\brakes?\b|\bhoes?\b|\bforks?\b|cultivator|aerator|scarifier|seed|spreader|weeder/,
    l('Sprout'),
  ],
  [/hose|sprinkler|watering|water butt|irrigation|\bpumps?\b/, l('Droplets')],
  [/\btrees?\b|\blogs?\b|firewood|chipper|shredder|mulcher/, l('TreePine')],
  [/fence|fencing|post driver|post rammer/, l('Fence')],
  [/hedge|shrub|\bbush/, l('Shrub')],
  [
    /sack truck|hand ?truck|dolly|trolley|\bcarts?\b|furniture slider/,
    g('handtruck'),
  ],

  // Camping, outdoors and travel.
  [/torch|flashlight|head ?lamp/, l('Flashlight')],
  [/\btents?\b|gazebo|marquee|awning|canopy|bivvy/, g('tent')],
  [/air ?bed|camp ?bed|mattress|guest bed/, l('Bed')],
  [/sleeping|backpack|rucksack|daypack|hammock|camping mat/, l('Backpack')],
  [
    /lantern|\blamps?\b|work ?light|flood ?light|\blights?\b|\bled\b/,
    l('Lightbulb'),
  ],
  [
    /baby|\bpram\b|buggy|stroller|push ?chair|high ?chair|car seat|\bcot\b|play ?pen|bouncer/,
    l('Baby'),
  ],
  [/chair|stool|\bseats?\b|\bbench\b/, l('Armchair')],
  [/kayak|canoe|paddle|surf ?board|body ?board|wetsuit|\bsup\b/, l('Kayak')],
  [/\bboats?\b|dinghy|\bsail/, l('Sailboat')],
  [/fishing|\brods?\b|tackle|\breel\b/, l('FishingHook')],
  [/binocular|monocular/, l('Binoculars')],
  [/telescope/, l('Telescope')],
  [/trailer|tow ?bar|roof (box|rack)/, l('Truck')],
  [/caravan|camper|motorhome/, l('Caravan')],

  // Electronics, sport and home.
  [/camera|gopro|dslr|\blens\b|tripod|gimbal|drone/, l('Camera')],
  [/projector|\bscreens?\b/, l('Projector')],
  [
    /speaker|pa system|sound system|\bamp\b|amplifier|subwoofer|\bdj\b/,
    l('Speaker'),
  ],
  [/\bmic\b|microphone|karaoke/, l('Mic')],
  [/\btv\b|television|monitor/, l('Tv')],
  [
    /console|playstation|xbox|nintendo|\bswitch\b|\bgames?\b|vr headset/,
    l('Gamepad2'),
  ],
  [/laptop|computer|tablet|ipad/, l('Laptop')],
  [/printer|scanner|laminator/, l('Printer')],
  [/radio|walkie/, l('Radio')],
  [
    /dumbbell|kettlebell|\bweights?\b|barbell|\bgym\b|treadmill|exercise|rowing machine|yoga/,
    l('Dumbbell'),
  ],
  [
    /\bballs?\b|\bnets?\b|badminton|tennis|football|volleyball|croquet|\bgoals?\b|cricket|golf|frisbee/,
    l('Volleyball'),
  ],
  [/sewing|overlocker|\birons?\b|ironing|garment|clothes steamer/, l('Shirt')],
  [/\bscales?\b|weighing/, l('Scale')],
  [/boxes|crates?|packing|removal/, l('Package')],
  [/\btiles?\b|tiling|grout|brick/, l('BrickWall')],
];

export const CATEGORY_ICON: Record<ToolCategory, IconKey> = {
  power_tools: g('drill'),
  hand_tools: l('Hammer'),
  garden: l('Shovel'),
  kitchen: l('CookingPot'),
  camping: g('tent'),
  cleaning: l('SprayCan'),
  ladders: g('ladder'),
  other: l('Box'),
};

/** The tool's own icon when its name names one; otherwise its category's. */
export function iconKeyFor(category: ToolCategory, name?: string): IconKey {
  const words = name?.toLowerCase().replace(/[^a-z0-9]+/g, ' ') ?? '';
  return (
    NAME_RULES.find(([pattern]) => pattern.test(words))?.[1] ??
    CATEGORY_ICON[category]
  );
}
