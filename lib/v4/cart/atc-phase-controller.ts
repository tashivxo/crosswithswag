export type AtcPhase = "idle" | "adding" | "added" | "need-size";

export type AtcPhaseTiming = {
  textSwapMs: number;
  addingDwellMs: number;
  addedHoldMs: number;
  needSizeHintMs: number;
};

export const ATC_PHASE_TIMING: AtcPhaseTiming = {
  textSwapMs: 200,
  addingDwellMs: 80,
  addedHoldMs: 900,
  needSizeHintMs: 1800,
};

export type AtcPhaseScheduler = {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
};

export type CreateAtcPhaseControllerOptions = {
  onAdd: () => void;
  timing?: AtcPhaseTiming;
  scheduler?: AtcPhaseScheduler;
};

export type AtcPhaseController = {
  readonly phase: AtcPhase;
  readonly isLocked: boolean;
  activate(): boolean;
  flashNeedSize(): void;
  dispose(): void;
  subscribe(listener: (phase: AtcPhase) => void): () => void;
};

const defaultScheduler: AtcPhaseScheduler = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
};

function isLockingPhase(phase: AtcPhase): boolean {
  return phase === "adding" || phase === "added";
}

export function createAtcPhaseController(
  options: CreateAtcPhaseControllerOptions,
): AtcPhaseController {
  const timing = options.timing ?? ATC_PHASE_TIMING;
  const scheduler = options.scheduler ?? defaultScheduler;
  const { onAdd } = options;

  let phase: AtcPhase = "idle";
  let disposed = false;
  const timerIds: unknown[] = [];
  const listeners = new Set<(next: AtcPhase) => void>();

  function clearTimers() {
    for (const id of timerIds) scheduler.clearTimeout(id);
    timerIds.length = 0;
  }

  function setPhase(next: AtcPhase) {
    if (phase === next) return;
    phase = next;
    for (const listener of [...listeners]) listener(phase);
  }

  function schedule(ms: number, fn: () => void) {
    if (disposed) return;
    const id = scheduler.setTimeout(() => {
      const index = timerIds.indexOf(id);
      if (index !== -1) timerIds.splice(index, 1);
      if (disposed) return;
      fn();
    }, ms);
    timerIds.push(id);
  }

  function activate(): boolean {
    if (disposed || isLockingPhase(phase)) return false;

    clearTimers();
    setPhase("adding");
    onAdd();
    if (disposed) return true;

    const addingMs = timing.textSwapMs + timing.addingDwellMs;
    schedule(addingMs, () => {
      clearTimers();
      setPhase("added");
      if (disposed) return;
      schedule(timing.addedHoldMs, () => {
        setPhase("idle");
      });
    });
    schedule(addingMs + timing.addedHoldMs, () => {
      setPhase("idle");
    });
    return true;
  }

  function flashNeedSize() {
    if (disposed || isLockingPhase(phase)) return;
    clearTimers();
    setPhase("need-size");
    if (disposed) return;
    schedule(timing.needSizeHintMs, () => {
      setPhase("idle");
    });
  }

  function dispose() {
    disposed = true;
    clearTimers();
    listeners.clear();
  }

  return {
    get phase() {
      return phase;
    },
    get isLocked() {
      return isLockingPhase(phase);
    },
    activate,
    flashNeedSize,
    dispose,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
