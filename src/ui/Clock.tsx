import { formatHour, useClock } from '../state/clock.ts';

export function Clock() {
  const { hour, setHour } = useClock();
  return (
    <label className="clock">
      <output>{formatHour(hour)}</output>
      <input
        type="range"
        min={0}
        max={24}
        step={0.25}
        value={hour}
        aria-label="Time of day"
        aria-valuetext={formatHour(hour)}
        onChange={(e) => setHour(e.currentTarget.valueAsNumber)}
        // Give the arrow keys back to walking after a mouse drag.
        onPointerUp={(e) => e.currentTarget.blur()}
      />
    </label>
  );
}
