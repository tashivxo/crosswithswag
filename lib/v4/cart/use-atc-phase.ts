"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  createAtcPhaseController,
  type AtcPhase,
  type AtcPhaseController,
} from "@/lib/v4/cart/atc-phase-controller";

export type UseAtcPhase = {
  phase: AtcPhase;
  isLocked: boolean;
  activate: () => boolean;
  flashNeedSize: () => void;
};

/**
 * React adapter around `createAtcPhaseController`.
 * Strict Mode cleanup disposes the instance; the replay must create a new one.
 * `onAdd` is stored after layout so click-time product/size is current.
 */
export function useAtcPhase(onAdd: () => void): UseAtcPhase {
  const onAddRef = useRef(onAdd);
  const controllerRef = useRef<AtcPhaseController | null>(null);
  const [phase, setPhase] = useState<AtcPhase>("idle");

  useLayoutEffect(() => {
    onAddRef.current = onAdd;
  });

  useLayoutEffect(() => {
    const controller = createAtcPhaseController({
      onAdd: () => {
        onAddRef.current();
      },
    });
    controllerRef.current = controller;
    const unsubscribe = controller.subscribe(setPhase);
    return () => {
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

  return {
    phase,
    isLocked: phase === "adding" || phase === "added",
    activate,
    flashNeedSize,
  };
}
