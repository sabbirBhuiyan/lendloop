/**
 * A generated survey map for the landing hero: contour lines traced from a
 * smooth height field with marching squares, a hedge, a stream and a lane.
 * Pure and deterministic, so it renders on the server (no client JS) and
 * prerenders into the static shell. Decoration only: it shows no places and
 * no pins, because LendLoop never stores where anyone lives.
 */
const WIDTH = 1440;
const HEIGHT = 820;
const STEP = 24;
const LEVELS = Array.from({ length: 11 }, (_, index) => 0.2 + index * 0.06);

function heightAt(x: number, y: number): number {
  const nx = x / WIDTH;
  const ny = y / HEIGHT;
  return (
    0.5 +
    0.22 * Math.sin(nx * 4.1 + ny * 1.3) +
    0.18 * Math.cos(nx * 2.3 - ny * 3.7 + 1.1) +
    0.12 * Math.sin((nx + ny) * 6.2 + 0.4) +
    0.06 * Math.cos(nx * 9.1 - ny * 2.2)
  );
}

type Point = [number, number];

function lerp(
  a: Point,
  b: Point,
  va: number,
  vb: number,
  level: number,
): Point {
  const t = (level - va) / (vb - va);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function contourPath(level: number): string {
  const parts: string[] = [];
  const fmt = (p: Point) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  for (let y = 0; y < HEIGHT; y += STEP) {
    for (let x = 0; x < WIDTH; x += STEP) {
      const corners: Point[] = [
        [x, y],
        [x + STEP, y],
        [x + STEP, y + STEP],
        [x, y + STEP],
      ];
      const values = corners.map(([cx, cy]) => heightAt(cx, cy));
      const crossings: Point[] = [];
      for (let edge = 0; edge < 4; edge++) {
        const next = (edge + 1) % 4;
        const above = values[edge] >= level;
        if (above !== values[next] >= level) {
          crossings.push(
            lerp(
              corners[edge],
              corners[next],
              values[edge],
              values[next],
              level,
            ),
          );
        }
      }
      for (let index = 0; index + 1 < crossings.length; index += 2) {
        parts.push(`M${fmt(crossings[index])}L${fmt(crossings[index + 1])}`);
      }
    }
  }
  return parts.join('');
}

const CONTOURS = LEVELS.map((level, index) => ({
  d: contourPath(level),
  isIndex: index % 5 === 4,
}));

const HEDGES = [
  'M760 0 C 740 160 800 300 770 460 S 720 700 760 820',
  'M770 460 C 960 430 1140 500 1440 470',
  'M1110 0 C 1090 120 1150 260 1120 452',
];
const STREAM = 'M1440 610 C 1290 640 1180 700 1010 690 S 760 760 600 820';
const LANE = 'M920 820 C 950 660 900 560 980 440 S 1200 260 1240 0';

export function SurveyMap() {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMid slice"
      className="hero-map pointer-events-none absolute inset-0 size-full"
    >
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        {CONTOURS.map(({ d, isIndex }, index) => (
          <path
            key={index}
            d={d}
            className="stroke-contour"
            strokeOpacity={isIndex ? 0.5 : 0.26}
            strokeWidth={isIndex ? 1.4 : 1}
          />
        ))}
        <path
          d={STREAM}
          className="stroke-water"
          strokeWidth={2.2}
          strokeOpacity={0.7}
        />
        <path
          d={LANE}
          className="stroke-muted"
          strokeWidth={10}
          strokeOpacity={0.28}
        />
        <path d={LANE} className="stroke-paper" strokeWidth={8} />
        {HEDGES.map((d) => (
          <path
            key={d}
            d={d}
            className="stroke-hedge"
            strokeWidth={2.4}
            strokeDasharray="0.1 7"
            strokeOpacity={0.75}
          />
        ))}
      </g>
    </svg>
  );
}
