"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CommerceHead } from "@/components/v4/chapters/CommerceHead";
import { orderConfirmedCopy } from "@/lib/copy";
import { apiBaseUrl, fetchOrderConfirmation } from "@/lib/v4/checkout-api";
import {
  CHECKOUT_SESSION_KEY,
  STUB_ORDER_STORAGE_KEY,
  parseCheckoutSession,
  parseStubOrder,
} from "@/lib/v4/order";

function subscribeNever() {
  return () => {};
}

function readStubOrderText() {
  try {
    return window.sessionStorage.getItem(STUB_ORDER_STORAGE_KEY);
  } catch {
    return null;
  }
}

function readCheckoutSessionText() {
  try {
    return window.sessionStorage.getItem(CHECKOUT_SESSION_KEY);
  } catch {
    return null;
  }
}

function readRefFromLocation() {
  try {
    const ref = new URLSearchParams(window.location.search).get("ref");
    return ref && /^SWAG-[0-9A-Z]{6}$/.test(ref) ? ref : null;
  } catch {
    return null;
  }
}

export function OrderConfirmedChapter() {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const stored = useSyncExternalStore(
    subscribeNever,
    readStubOrderText,
    () => null,
  );
  const sessionText = useSyncExternalStore(
    subscribeNever,
    readCheckoutSessionText,
    () => null,
  );
  const queryRef = useSyncExternalStore(
    subscribeNever,
    readRefFromLocation,
    () => null,
  );
  const stub = parseStubOrder(stored);
  const session = parseCheckoutSession(sessionText);
  const ref = queryRef ?? session?.ref ?? stub?.ref ?? null;
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!ref || !session?.email || !apiBaseUrl()) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const order = await fetchOrderConfirmation(ref, session.email);
        if (!cancelled && order) setStatus(order.status);
      } catch {
        // Keep the static confirmation; ITN may still be in flight.
      }
    };
    void poll();
    const id = window.setInterval(() => {
      void poll();
    }, 2000);
    const stop = window.setTimeout(() => window.clearInterval(id), 30000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.clearTimeout(stop);
    };
  }, [ref, session?.email]);

  const meta =
    status === "PAID"
      ? orderConfirmedCopy.paid
      : status
        ? orderConfirmedCopy.waiting
        : orderConfirmedCopy.state;

  return (
    <section id="order-confirmed" className="chapter cm">
      <CommerceHead
        id="order-confirmed-head"
        label={orderConfirmedCopy.label}
        meta={meta}
        title={orderConfirmedCopy.title}
        titleRef={headingRef}
      />

      <div className="wrap cm-main cm-confirmed">
        {ref ? (
          <div className="cm-order">
            <p className="lbl">{orderConfirmedCopy.numberLabel}</p>
            <p className="cm-order__number">{ref}</p>
          </div>
        ) : null}
        <p className="body-copy voice">{orderConfirmedCopy.body}</p>
        <p className="lbl cm-note">
          {orderConfirmedCopy.refundsLead}{" "}
          <Link className="cm-pay-note__link" href={orderConfirmedCopy.refundsLink.href}>
            {orderConfirmedCopy.refundsLink.label}
          </Link>
          .
        </p>
        <div className="cta-row">
          <Link className="btn btn--clay cm-cta cm-cta--auto" href="/#shop">
            {orderConfirmedCopy.cta}
          </Link>
        </div>
      </div>
    </section>
  );
}
