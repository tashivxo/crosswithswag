import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  ATC_PHASE_TIMING,
  createAtcPhaseController,
  type AtcPhase,
  type AtcPhaseController,
  type AtcPhaseScheduler,
} from "@/lib/v4/cart/atc-phase-controller";

function createControllableScheduler() {
  let now = 0;
  const tasks = new Map<number, { at: number; fn: () => void }>();
  let nextId = 1;

  const scheduler: AtcPhaseScheduler = {
    setTimeout(fn, ms) {
      const id = nextId++;
      tasks.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout(id) {
      tasks.delete(id as number);
    },
  };

  function passTime(ms: number) {
    now += ms;
  }

  function runDueTasks() {
    const due = [...tasks.entries()]
      .filter(([, task]) => task.at <= now)
      .sort((a, b) => a[1].at - b[1].at);
    for (const [id, task] of due) {
      tasks.delete(id);
      task.fn();
    }
  }

  function runNextDueTask() {
    const due = [...tasks.entries()]
      .filter(([, task]) => task.at <= now)
      .sort((a, b) => a[1].at - b[1].at);
    const next = due[0];
    if (!next) return false;
    const [id, task] = next;
    tasks.delete(id);
    task.fn();
    return true;
  }

  /** Jump the clock without running callbacks (simulated event-loop stall). */
  function stallJump(ms: number) {
    passTime(ms);
  }

  /** Flush every timer due at the current instant (batch stall recovery). */
  function batchDrain() {
    runDueTasks();
  }

  return {
    scheduler,
    passTime,
    stallJump,
    runDueTasks,
    batchDrain,
    runNextDueTask,
    pendingCount() {
      return tasks.size;
    },
    now() {
      return now;
    },
  };
}

function createFakeScheduler() {
  let now = 0;
  const tasks = new Map<number, { at: number; fn: () => void }>();
  let nextId = 1;

  const scheduler: AtcPhaseScheduler = {
    setTimeout(fn, ms) {
      const id = nextId++;
      tasks.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout(id) {
      tasks.delete(id as number);
    },
  };

  function runDueTasks() {
    const due = [...tasks.entries()]
      .filter(([, task]) => task.at <= now)
      .sort((a, b) => a[1].at - b[1].at);
    for (const [id, task] of due) {
      tasks.delete(id);
      task.fn();
    }
  }

  return {
    scheduler,
    /** Steps to each deadline in order; avoids one-shot jump batching. */
    advance(ms: number) {
      const target = now + ms;
      while (now < target) {
        const nextDeadline = [...tasks.values()]
          .filter((task) => task.at > now)
          .reduce<number | null>(
            (soonest, task) =>
              soonest === null ? task.at : Math.min(soonest, task.at),
            null,
          );
        const nextStop = nextDeadline === null ? target : Math.min(target, nextDeadline);
        now = nextStop;
        runDueTasks();
      }
    },
    pendingCount() {
      return tasks.size;
    },
  };
}

function mountController(
  onAdd: () => void,
): { controller: AtcPhaseController; clock: ReturnType<typeof createFakeScheduler> } {
  const clock = createFakeScheduler();
  const controller = createAtcPhaseController({
    onAdd,
    scheduler: clock.scheduler,
    timing: ATC_PHASE_TIMING,
  });
  return { controller, clock };
}

describe("atc-phase-controller (PDP add-to-cart orchestration)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("activate", () => {
    it("calls onAdd synchronously exactly once on first acceptance", () => {
      const callOrder: string[] = [];
      const onAdd = vi.fn(() => {
        callOrder.push("onAdd");
      });
      const { controller } = mountController(onAdd);

      expect(controller.phase).toBe("idle");
      callOrder.push("before-activate");
      expect(controller.activate()).toBe(true);
      callOrder.push("after-activate");

      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(onAdd.mock.invocationCallOrder[0]).toBe(1);
      expect(callOrder).toEqual(["before-activate", "onAdd", "after-activate"]);
      expect(controller.activate()).toBe(false);
      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(controller.phase).toBe("adding");
      expect(controller.isLocked).toBe(true);
    });

    it("ignores repeat activation while adding or added", () => {
      const onAdd = vi.fn();
      const { controller, clock } = mountController(onAdd);

      expect(controller.activate()).toBe(true);
      expect(controller.activate()).toBe(false);
      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(controller.phase).toBe("adding");

      clock.advance(ATC_PHASE_TIMING.textSwapMs + ATC_PHASE_TIMING.addingDwellMs);
      expect(controller.phase).toBe("added");
      expect(controller.activate()).toBe(false);
      expect(onAdd).toHaveBeenCalledTimes(1);
    });

    it("returns to idle and unlocks after the added hold", () => {
      const onAdd = vi.fn();
      const { controller, clock } = mountController(onAdd);

      controller.activate();
      clock.advance(ATC_PHASE_TIMING.textSwapMs + ATC_PHASE_TIMING.addingDwellMs);
      expect(controller.phase).toBe("added");

      clock.advance(ATC_PHASE_TIMING.addedHoldMs);
      expect(controller.phase).toBe("idle");
      expect(controller.isLocked).toBe(false);
      expect(onAdd).toHaveBeenCalledTimes(1);
    });

    it("allows a new add after the cycle completes", () => {
      const onAdd = vi.fn();
      const { controller, clock } = mountController(onAdd);

      controller.activate();
      clock.advance(
        ATC_PHASE_TIMING.textSwapMs +
          ATC_PHASE_TIMING.addingDwellMs +
          ATC_PHASE_TIMING.addedHoldMs,
      );
      expect(controller.activate()).toBe(true);
      expect(onAdd).toHaveBeenCalledTimes(2);
    });

    it("starts the added hold when stalled timers are batch-drained late", () => {
      const clock = createControllableScheduler();
      const onAdd = vi.fn();
      const controller = createAtcPhaseController({
        onAdd,
        scheduler: clock.scheduler,
        timing: ATC_PHASE_TIMING,
      });

      const stallMs = 1500;

      controller.activate();
      expect(controller.phase).toBe("adding");

      clock.stallJump(stallMs);
      expect(clock.now()).toBe(stallMs);
      expect(controller.phase).toBe("adding");

      clock.batchDrain();
      expect(controller.phase).toBe("added");

      clock.passTime(ATC_PHASE_TIMING.addedHoldMs - 1);
      clock.runDueTasks();
      expect(controller.phase).toBe("added");

      clock.passTime(1);
      clock.runDueTasks();
      expect(controller.phase).toBe("idle");
    });
  });

  describe("dispose", () => {
    it("clears presentation timers without calling onAdd again", () => {
      const onAdd = vi.fn();
      const { controller, clock } = mountController(onAdd);

      controller.activate();
      expect(onAdd).toHaveBeenCalledTimes(1);

      controller.dispose();
      expect(clock.pendingCount()).toBe(0);

      clock.advance(
        ATC_PHASE_TIMING.textSwapMs +
          ATC_PHASE_TIMING.addingDwellMs +
          ATC_PHASE_TIMING.addedHoldMs +
          5000,
      );
      expect(onAdd).toHaveBeenCalledTimes(1);
    });

    it("does not mutate cart when disposed before any activation", () => {
      const onAdd = vi.fn();
      const { controller, clock } = mountController(onAdd);

      controller.dispose();
      clock.advance(10_000);
      expect(onAdd).not.toHaveBeenCalled();
    });

    it("does not invoke onAdd on dispose even if still in adding presentation", () => {
      const onAdd = vi.fn();
      const { controller, clock } = mountController(onAdd);

      controller.activate();
      clock.advance(ATC_PHASE_TIMING.textSwapMs);
      controller.dispose();

      clock.advance(ATC_PHASE_TIMING.addingDwellMs + ATC_PHASE_TIMING.addedHoldMs);
      expect(onAdd).toHaveBeenCalledTimes(1);
    });

    it("does not queue presentation timers when onAdd synchronously disposes", () => {
      const clock = createFakeScheduler();
      const controllerRef: { current?: AtcPhaseController } = {};
      const onAdd = vi.fn(() => {
        controllerRef.current?.dispose();
      });
      const controller = createAtcPhaseController({
        onAdd,
        scheduler: clock.scheduler,
        timing: ATC_PHASE_TIMING,
      });
      controllerRef.current = controller;

      controller.activate();
      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(clock.pendingCount()).toBe(0);

      clock.advance(
        ATC_PHASE_TIMING.textSwapMs +
          ATC_PHASE_TIMING.addingDwellMs +
          ATC_PHASE_TIMING.addedHoldMs +
          5000,
      );
      expect(controller.phase).toBe("adding");
    });
  });

  describe("flashNeedSize (shop size hint)", () => {
    it("shows need-size without calling onAdd and without locking activation", () => {
      const onAdd = vi.fn();
      const { controller } = mountController(onAdd);

      controller.flashNeedSize();
      expect(controller.phase).toBe("need-size");
      expect(onAdd).not.toHaveBeenCalled();
      expect(controller.isLocked).toBe(false);
    });

    it("allows activate during the hint when size is now valid", () => {
      const onAdd = vi.fn();
      const { controller, clock } = mountController(onAdd);

      controller.flashNeedSize();
      expect(controller.phase).toBe("need-size");

      expect(controller.activate()).toBe(true);
      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(controller.phase).toBe("adding");
      expect(controller.isLocked).toBe(true);

      clock.advance(ATC_PHASE_TIMING.textSwapMs + ATC_PHASE_TIMING.addingDwellMs);
      expect(controller.phase).toBe("added");
    });

    it("returns to idle after the hint duration when no add occurs", () => {
      const onAdd = vi.fn();
      const { controller, clock } = mountController(onAdd);

      controller.flashNeedSize();
      clock.advance(ATC_PHASE_TIMING.needSizeHintMs);
      expect(controller.phase).toBe("idle");
      expect(onAdd).not.toHaveBeenCalled();
      expect(controller.isLocked).toBe(false);
    });

    it("cancels the hint reset timer when activate supersedes the hint", () => {
      const onAdd = vi.fn();
      const { controller, clock } = mountController(onAdd);

      controller.flashNeedSize();
      const nearHintDeadlineMs = ATC_PHASE_TIMING.needSizeHintMs - 100;
      clock.advance(nearHintDeadlineMs);
      expect(controller.phase).toBe("need-size");
      expect(onAdd).not.toHaveBeenCalled();

      expect(controller.activate()).toBe(true);
      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(controller.phase).toBe("adding");

      clock.advance(100);
      expect(controller.phase).toBe("adding");
      expect(onAdd).toHaveBeenCalledTimes(1);
    });
  });

  describe("shared phase (main + sticky)", () => {
    it("exposes one phase for multiple listeners", () => {
      const onAdd = vi.fn();
      const { controller, clock } = mountController(onAdd);
      const phases: AtcPhase[] = [];

      const unsubscribe = controller.subscribe((phase) => {
        phases.push(phase);
      });

      controller.activate();
      clock.advance(ATC_PHASE_TIMING.textSwapMs + ATC_PHASE_TIMING.addingDwellMs);
      clock.advance(ATC_PHASE_TIMING.addedHoldMs);

      unsubscribe();
      expect(phases).toEqual(["adding", "added", "idle"]);
    });
  });
});