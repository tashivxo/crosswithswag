"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { checkoutCopy } from "@/lib/copy";
import { getLenis } from "@/lib/lenis";
import {
  PAXI_MAP_PAGE,
  PAXI_MAP_SRC,
  isPaxiOrigin,
  paxiPointFromMessage,
  type PaxiPoint,
} from "@/lib/v4/paxi";

export function PaxiLocator({
  onPoint,
}: {
  onPoint: (point: PaxiPoint) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  const activate = useCallback(() => setActive(true), []);
  const deactivate = useCallback(() => setActive(false), []);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!active || !wrap) return;

    getLenis()?.stop();
    wrap.addEventListener("pointerleave", deactivate);

    return () => {
      wrap.removeEventListener("pointerleave", deactivate);
      getLenis()?.start();
    };
  }, [active, deactivate]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isPaxiOrigin(event.origin)) return;
      const point = paxiPointFromMessage(event.data);
      if (point) onPoint(point);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onPoint]);

  return (
    <div className="cm-paxi">
      <p className="lbl cm-note">{checkoutCopy.paxiHint}</p>
      <div
        ref={wrapRef}
        className={active ? "cm-paxi__embed is-active" : "cm-paxi__embed"}
        {...(active ? { "data-lenis-prevent": "" } : {})}
      >
        <iframe
          className="cm-paxi__map"
          title="PEP Paxi collect points"
          src={PAXI_MAP_SRC}
          allow="geolocation"
          tabIndex={active ? 0 : -1}
        />
        {active ? null : (
          <div
            className="cm-paxi__gate"
            role="button"
            tabIndex={0}
            aria-label="Use the Paxi map"
            onClick={activate}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                activate();
              }
            }}
          />
        )}
      </div>
      <a
        className="tlink"
        href={PAXI_MAP_PAGE}
        target="_blank"
        rel="noreferrer"
      >
        {checkoutCopy.paxiMapLink}
      </a>
    </div>
  );
}
