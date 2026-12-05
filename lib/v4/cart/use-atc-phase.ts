"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  createAtcPhaseController,
  type AtcPhase,
  type AtcPhaseController,
} from "@/lib/v4/cart/atc-phase-controller";

export type AtcPhaseIdentity = {
  productKey: string;
  size: string | null;
};

export type UseAtcPhase = {
  phase: AtcPhase;
  isLocked: boolean;
  /** Controller wired after first layout effect — avoid silent no-ops before this. */
  ready: boolean;
  /** True only while adding/added and the current choice is the accepted snapshot. */
  feedbackActive: boolean;
  activate: () => boolean;
  flashNeedSize: () => void;
};

function sameIdentity(
  current: AtcPhaseIdentity,
  accepted: { productKey: string; size: string } | null,
): boolean {
  return (
    accepted !== null &&
    current.productKey === accepted.productKey &&
    current.size === accepted.size
  );
}

/**
 * React adapter around `createAtcPhaseController`.
 * Strict Mode cleanup disposes the instance; the replay must create a new one.
 * `onAdd` and identity are stored after layout so click-time product/size is current.
 * Feedback labels bind to the snapshot taken on accepted add only.
 */
export function useAtcPhase(
  onAdd: () => void,
  identity: AtcPhaseIdentity,
): UseAtcPhase {
  const onAddRef = useRef(onAdd);
  const identityRef = useRef(identity);
  const controllerRef = useRef<AtcPhaseController | null>(null);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<AtcPhase>("idle");
  const [accepted, setAccepted] = useState<{
    productKey: string;
    size: string;
  } | null>(null);

  useLayoutEffect(() => {
    onAddRef.current = onAdd;
    identityRef.current = identity;
  });

  useLayoutEffect(() => {
    const controller = createAtcPhaseController({
      onAdd: () => {
        const current = identityRef.current;
        if (current.size) {
          setAccepted({ productKey: current.productKey, size: current.size });
        }
        onAddRef.current();
      },
    });
    controllerRef.current = controller;
    // Phase controller exists only after this layout effect; surface that to ATC chrome.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data-atc-ready must update after mount
    setReady(true);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- match controller before first paint
    setPhase(controller.phase);
    const unsubscribe = controller.subscribe((next) => {
      setPhase(next);
      if (next === "idle") setAccepted(null);
    });
    return () => {
      setReady(false);
      unsubscribe();
      controller.dispose();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, []);

  const activate = useCallback(() => controllerRef.current?.activate() ?? false, []);
  const flashNeedSize = useCallback(() => {
    controllerRef.current?.flashNeedSize();
  }, []);

  const isLocked = phase === "adding" || phase === "added";

  return {
    phase,
    isLocked,
    ready,
    feedbackActive: isLocked && sameIdentity(identity, accepted),
    activate,
    flashNeedSize,
  };
}
