/**
 * Development seed data. Internal: runnable only with deploy access.
 *
 *   npx convex run seed:demo
 *   npx convex run seed:demo '{"borrowerEmail":"you@example.com"}'
 *
 * The second form also makes *you* the borrower of an overdue loan (Sam's
 * tent), so the
 * daily reminder workflow emails you (Mailpit) and the reminder shows up
 * under "My requests". Idempotent: re-running changes nothing.
 */
import { v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { internalMutation, type MutationCtx } from './_generated/server';
import { advanceClock } from './lib/clock';
import { addDays } from './lib/dates';
import type { ToolCategory, ToolCondition } from './lib/domain';

const NEIGHBOURS = [
  { key: 'maya', displayName: 'Maya', isTrustedLender: true },
  { key: 'sam', displayName: 'Sam', isTrustedLender: false },
  { key: 'priya', displayName: 'Priya', isTrustedLender: true },
  { key: 'leo', displayName: 'Leo', isTrustedLender: false },
  { key: 'aisha', displayName: 'Aisha', isTrustedLender: true },
  { key: 'tom', displayName: 'Tom', isTrustedLender: false },
] as const;
type NeighbourKey = (typeof NEIGHBOURS)[number]['key'];

const TOOLS: {
  owner: NeighbourKey;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
}[] = [
  {
    owner: 'maya',
    name: 'Cordless drill (18V)',
    category: 'power_tools',
    condition: 'like_new',
    description:
      'Two batteries and a basic bit set. Please charge before returning.',
  },
  {
    owner: 'maya',
    name: 'Hedge trimmer',
    category: 'garden',
    condition: 'good',
    description: 'Electric, 50 cm blade. Extension cord not included.',
  },
  {
    owner: 'maya',
    name: 'Spirit level and tape measure',
    category: 'hand_tools',
    condition: 'good',
    description: '120 cm level and an 8 m tape. Ideal for hanging shelves.',
  },
  {
    owner: 'sam',
    name: 'Extension ladder (6 m)',
    category: 'ladders',
    condition: 'good',
    description: 'Aluminium, fits in a hatchback with the seats down.',
  },
  {
    owner: 'sam',
    name: 'Two-person tent',
    category: 'camping',
    condition: 'fair',
    description: 'Waterproof, one pole slightly bent but works fine.',
  },
  {
    owner: 'sam',
    name: 'Stand mixer',
    category: 'kitchen',
    condition: 'like_new',
    description: 'Dough hook, whisk and paddle included.',
  },
  {
    owner: 'priya',
    name: 'Pressure washer',
    category: 'cleaning',
    condition: 'good',
    description: '1800 W. Great for patios and bikes.',
  },
  {
    owner: 'priya',
    name: 'Socket set (40 pc)',
    category: 'hand_tools',
    condition: 'worn',
    description: 'Metric and imperial. A couple of sockets missing.',
  },
  {
    owner: 'priya',
    name: 'Camping stove',
    category: 'camping',
    condition: 'new',
    description: 'Single burner, gas canister not included.',
  },
  {
    owner: 'leo',
    name: 'Lawn mower',
    category: 'garden',
    condition: 'good',
    description: 'Petrol, self-propelled, 46 cm cut. Topped up with fuel.',
  },
  {
    owner: 'leo',
    name: 'Circular saw',
    category: 'power_tools',
    condition: 'like_new',
    description: 'Fresh 24-tooth blade and a guide rail. Goggles in the case.',
  },
  {
    owner: 'leo',
    name: 'Paint roller and tray set',
    category: 'other',
    condition: 'new',
    description: 'Two roller sizes, extension pole and drop cloth.',
  },
  {
    owner: 'aisha',
    name: 'Carpet cleaner',
    category: 'cleaning',
    condition: 'like_new',
    description: 'Upright, with an upholstery tool. Shampoo sample included.',
  },
  {
    owner: 'aisha',
    name: 'Cast-iron casserole pot',
    category: 'kitchen',
    condition: 'good',
    description: '6 litres, oven-safe lid. Feeds a crowd.',
  },
  {
    owner: 'aisha',
    name: 'Step ladder (5 tread)',
    category: 'ladders',
    condition: 'good',
    description: 'Folds flat, with a tool tray on top.',
  },
  {
    owner: 'aisha',
    name: 'Bike repair stand',
    category: 'other',
    condition: 'fair',
    description: 'Clamp stand, track pump and a set of tyre levers.',
  },
  {
    owner: 'tom',
    name: 'Impact driver',
    category: 'power_tools',
    condition: 'good',
    description: 'Compact 18V, one battery. Takes standard hex bits.',
  },
  {
    owner: 'tom',
    name: 'Garden spade',
    category: 'garden',
    condition: 'worn',
    description: 'Stainless blade, long handle. Well used but sharp.',
  },
  {
    owner: 'tom',
    name: 'Claw hammer',
    category: 'hand_tools',
    condition: 'good',
    description: '16 oz, fibreglass handle.',
  },
];

async function ensureNeighbour(
  ctx: MutationCtx,
  key: NeighbourKey,
): Promise<Id<'users'>> {
  const tokenIdentifier = `demo|${key}`;
  const existing = await ctx.db
    .query('users')
    .withIndex('by_token', (q) => q.eq('tokenIdentifier', tokenIdentifier))
    .unique();
  if (existing) return existing._id;
  const spec = NEIGHBOURS.find((neighbour) => neighbour.key === key);
  return await ctx.db.insert('users', {
    tokenIdentifier,
    email: `${key}@lendloop.test`,
    displayName: spec?.displayName ?? key,
    role: 'user',
    isTrustedLender: spec?.isTrustedLender ?? false,
  });
}

export const demo = internalMutation({
  args: { borrowerEmail: v.optional(v.string()) },
  handler: async (ctx, { borrowerEmail }) => {
    const ids = {} as Record<NeighbourKey, Id<'users'>>;
    for (const { key } of NEIGHBOURS)
      ids[key] = await ensureNeighbour(ctx, key);

    const toolIds = new Map<string, Id<'tools'>>();
    for (const tool of TOOLS) {
      const ownerId = ids[tool.owner];
      const existing = (
        await ctx.db
          .query('tools')
          .withIndex('by_owner_status', (q) =>
            q.eq('ownerId', ownerId).eq('status', 'active'),
          )
          .take(50)
      ).find((row) => row.name === tool.name);
      toolIds.set(
        tool.name,
        existing?._id ??
          (await ctx.db.insert('tools', {
            ownerId,
            name: tool.name,
            category: tool.category,
            condition: tool.condition,
            description: tool.description,
            status: 'active',
            updatedAt: Date.now(),
          })),
      );
    }

    const date = await advanceClock(ctx);
    const borrower = borrowerEmail
      ? await ctx.db
          .query('users')
          .withIndex('by_email', (q) =>
            q.eq('email', borrowerEmail.toLowerCase()),
          )
          .unique()
      : null;
    if (borrowerEmail && !borrower) {
      throw new Error('Sign in to the app once with that email, then re-run.');
    }

    // Overdue loans so the reminder workflow has work: Maya has Sam's ladder;
    // with `borrowerEmail`, *you* have Sam's tent.
    const overdue = [
      { tool: 'Extension ladder (6 m)', borrowerId: ids.maya },
      ...(borrower
        ? [{ tool: 'Two-person tent', borrowerId: borrower._id }]
        : []),
    ];
    let created = 0;
    for (const { tool, borrowerId } of overdue) {
      const toolId = toolIds.get(tool);
      if (!toolId) continue;
      const lent = await ctx.db
        .query('loans')
        .withIndex('by_tool_status', (q) =>
          q.eq('toolId', toolId).eq('status', 'approved'),
        )
        .take(1);
      if (lent.length > 0) continue;
      const now = Date.now();
      await ctx.db.insert('loans', {
        toolId,
        ownerId: ids.sam,
        borrowerId,
        startDate: addDays(date, -6),
        endDate: addDays(date, -2),
        status: 'approved',
        decidedAt: now,
        updatedAt: now,
      });
      created++;
    }
    return {
      neighbours: NEIGHBOURS.length,
      tools: toolIds.size,
      overdueLoansCreated: created,
    };
  },
});
