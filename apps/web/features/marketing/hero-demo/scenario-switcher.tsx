import type { DemoScenario } from './types';

/**
 * One button per example. The current one shows how far its example has
 * played; choosing another restarts the demo on it.
 */
export function ScenarioSwitcher({
  scenarios,
  activeIndex,
  progress,
  onSelect,
}: {
  scenarios: readonly DemoScenario[];
  activeIndex: number;
  progress: number;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Choose an example">
      {scenarios.map((scenario, i) => {
        const active = i === activeIndex;
        return (
          <button
            key={scenario.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(i)}
            className={`relative overflow-hidden rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cue-400 ${
              active
                ? 'border-cue-400/50 bg-cue-500/15 text-white'
                : 'border-white/10 bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white/80'
            }`}
          >
            {scenario.label}
            {active ? (
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-cue-400"
                style={{ transform: `scaleX(${progress})` }}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
