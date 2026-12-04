import {
  CONDITION_LABELS,
  TOOL_CONDITIONS,
  type ToolCondition,
} from '@convex/lib/domain';
import { useId, type CSSProperties } from 'react';

/** What each condition promises a borrower, in a line. */
export const CONDITION_MEANINGS: Record<ToolCondition, string> = {
  new: 'Never used, or still in its box.',
  like_new: 'Used a few times. No marks, nothing missing.',
  good: 'Used and working well, with light marks from normal use.',
  fair: 'Works, with visible wear.',
  worn: 'Heavily used but still does the job.',
};

/** The same, plus a nudge for the person listing a worn tool. */
const CONDITION_NOTES: Record<ToolCondition, string> = {
  ...CONDITION_MEANINGS,
  fair: `${CONDITION_MEANINGS.fair} Mention any quirks below.`,
  worn: `${CONDITION_MEANINGS.worn} Say what to watch for below.`,
};

const SEGMENTS = 5;

/**
 * Condition is a scale, not a list: five steps from New to Well used, each
 * with a meter of how much life the tool has left. The highlight slides to
 * the chosen step and a line below says what that condition means. Native
 * radio inputs underneath, so arrow keys and screen readers work as usual;
 * each option's meaning is read with it.
 */
export function ConditionScale({
  value,
  onChange,
}: {
  value: ToolCondition;
  onChange: (value: ToolCondition) => void;
}) {
  const id = useId();
  const step = TOOL_CONDITIONS.indexOf(value);
  return (
    <fieldset>
      <legend className="field-legend">Condition</legend>
      <div
        className="condition-track"
        style={
          { '--step': step, '--steps': TOOL_CONDITIONS.length } as CSSProperties
        }
      >
        {TOOL_CONDITIONS.map((condition, index) => (
          <label key={condition} className="condition-step">
            <input
              type="radio"
              name="condition"
              value={condition}
              checked={value === condition}
              onChange={() => onChange(condition)}
              aria-describedby={`${id}-${condition}`}
              className="visually-hidden"
            />
            <WearMeter level={SEGMENTS - index} />
            <span>{CONDITION_LABELS[condition]}</span>
          </label>
        ))}
      </div>
      {/* All five lines share one grid cell and only the chosen one shows,
          so the cell is always as tall as the longest at this width and the
          form below never jumps. Screen readers hear each line as its
          option's description instead of here. */}
      <div aria-hidden className="condition-notes">
        {TOOL_CONDITIONS.map((condition) => (
          <p
            key={condition}
            id={`${id}-${condition}`}
            data-shown={value === condition ? '' : undefined}
          >
            {CONDITION_NOTES[condition]}
          </p>
        ))}
      </div>
    </fieldset>
  );
}

/** Life left, as five segments: New fills all five, Well used one. */
function WearMeter({ level }: { level: number }) {
  return (
    <span aria-hidden className="wear-meter">
      {Array.from({ length: SEGMENTS }, (_, index) => (
        <span
          key={index}
          data-on={index < level ? '' : undefined}
          style={{ '--i': index } as CSSProperties}
        />
      ))}
    </span>
  );
}
