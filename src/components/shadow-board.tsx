import type { ToolCategory } from '@convex/lib/domain';

import { ToolGlyph } from './category-icon';

type Hung = { category: ToolCategory; name: string; isOut?: boolean };

const BOARD: Hung[] = [
  { category: 'power_tools', name: 'drill' },
  { category: 'hand_tools', name: 'hammer' },
  { category: 'hand_tools', name: 'wrench' },
  { category: 'hand_tools', name: 'tape measure' },
  { category: 'hand_tools', name: 'saw', isOut: true },
  { category: 'garden', name: 'spade' },
];

/**
 * A workshop pegboard, drawn with the app's own tool icons: each tool hangs
 * from its peg and casts a soft shadow on the board; the one that's out
 * leaves only a dashed outline and a tag. The 404 page's picture; pure
 * markup and CSS.
 */
export function ShadowBoard() {
  return (
    <div aria-hidden className="shadow-board">
      <div className="shadow-board-grid stagger">
        {BOARD.map((tool) => (
          <div
            key={tool.name}
            className="shadow-slot"
            data-out={tool.isOut ? '' : undefined}
          >
            <span className="peg" />
            <span className="shadow-slot-art">
              <ToolGlyph
                category={tool.category}
                name={tool.name}
                className={tool.isOut ? 'shadow-trace' : 'shadow-tool'}
                strokeWidth={tool.isOut ? 1.1 : 1.35}
              />
            </span>
            {tool.isOut ? (
              <span className="out-tag">
                <span className="out-tag-body">
                  <span className="out-tag-label">Out</span>
                  <span className="num out-tag-code">404</span>
                </span>
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
