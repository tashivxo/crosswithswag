"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { flushSync } from "react-dom";
import { CartEmptyState } from "@/components/v4/cart/CartUi";
import { PaxiLocator } from "@/components/v4/checkout/PaxiLocator";
import { CommerceHead } from "@/components/v4/chapters/CommerceHead";
import { cartCopy, checkoutCopy } from "@/lib/copy";
import { orderTotalCents } from "@/lib/v4/cart/cart-math";
import { useCart } from "@/lib/v4/cart/CartProvider";
import {
  CHECKOUT_FIELD_ORDER,
  EMPTY_CHECKOUT_VALUES,
  describedByIds,
  errorId,
  fieldId,
  focusFirstInvalid,
  validateCheckout,
  type CheckoutErrors,
  type CheckoutField,
  type CheckoutValues,
} from "@/lib/v4/checkout";
import { apiBaseUrl } from "@/lib/v4/checkout-api";
import {
  CHECKOUT_SESSION_KEY,
  STUB_ORDER_STORAGE_KEY,
  createPaymentStub,
  serialiseCheckoutSession,
  serialiseStubOrder,
} from "@/lib/v4/order";
import { formatPrice } from "@/lib/v4/products";
import {
  isPaxiPickup,
  needsDeliveryAddress,
  shippingCents,
  type ShopShipMethod,
} from "@/lib/v4/shipping";
import { submitCheckoutPayment } from "@/lib/v4/submit-checkout";

function Field({
  field,
  type,
  value,
  error,
  errors,
  inputMode,
  required = true,
  onChange,
}: {
  field: CheckoutField;
  type: "text" | "email" | "tel";
  value: string;
  error?: string;
  errors: CheckoutErrors;
  inputMode?: "email" | "tel" | "text";
  required?: boolean;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const copy = checkoutCopy.fields[field];
  return (
    <div className="cm-field">
      <label className="cm-field__label" htmlFor={fieldId(field)}>
        {copy.label}
      </label>
      <input
        id={fieldId(field)}
        name={field}
        type={type}
        inputMode={inputMode}
        autoComplete={copy.autoComplete}
        className="cm-input"
        value={value}
        required={required}
        aria-required={required ? "true" : undefined}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedByIds(field, errors)}
        onChange={onChange}
      />
      {error ? (
        <p id={errorId(field)} className="cm-field__error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function CheckoutChapter() {
  const router = useRouter();
  const { lines, count, subtotalCents, clear } = useCart();
  const [values, setValues] = useState<CheckoutValues>(EMPTY_CHECKOUT_VALUES);
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [shipMethod, setShipMethod] = useState<ShopShipMethod>("PAXI_ECONOMY");
  const [paxiName, setPaxiName] = useState("");
  const [paxiAddress, setPaxiAddress] = useState("");
  const [pending, setPending] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const radioGroup = useId();
  const inFlight = useRef(false);
  const liveApi = Boolean(apiBaseUrl());

  const [payment] = useState(() =>
    createPaymentStub({
      schedule: (run, ms) => {
        const id = window.setTimeout(run, ms);
        return () => window.clearTimeout(id);
      },
      save: (order) => {
        try {
          window.sessionStorage.setItem(
            STUB_ORDER_STORAGE_KEY,
            serialiseStubOrder(order),
          );
        } catch {
          // Storage can be blocked; the confirmed page then simply has no reference to show.
        }
      },
      onConfirmed: () => {
        clear();
        router.push("/order/confirmed");
      },
    }),
  );

  useEffect(() => () => payment.cancel(), [payment]);

  const deliveryCents = shippingCents(shipMethod);
  const total = orderTotalCents(subtotalCents, deliveryCents);

  const onPaxiPoint = useCallback(
    (point: { code: string; name: string; address: string }) => {
      setValues((current) => ({ ...current, paxiCode: point.code }));
      setPaxiName(point.name);
      setPaxiAddress(point.address);
      setErrors((current) => {
        if (!current.paxiCode) return current;
        const rest = { ...current };
        delete rest.paxiCode;
        return rest;
      });
    },
    [],
  );

  const onFieldChange =
    (field: CheckoutField) => (event: ChangeEvent<HTMLInputElement>) => {
      const next = { ...values, [field]: event.target.value };
      setValues(next);
      if (errors[field]) {
        const rest = { ...errors };
        if (!validateCheckout(next, shipMethod)[field]) delete rest[field];
        setErrors(rest);
      }
    };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current || payment.isInFlight()) return;
    const found = validateCheckout(values, shipMethod);
    // Render the errors (and their aria-describedby links) before focus moves, so the
    // first invalid field is announced together with its message.
    flushSync(() => setErrors(found));
    if (focusFirstInvalid(found, (id) => document.getElementById(id))) return;

    if (liveApi) {
      inFlight.current = true;
      setPending(true);
      setSubmitError(null);
    }

    const result = await submitCheckoutPayment({
      live: liveApi,
      request: {
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        shipMethod,
        paxiCode: isPaxiPickup(shipMethod) ? values.paxiCode.trim() : undefined,
        paxiName: isPaxiPickup(shipMethod) ? paxiName || undefined : undefined,
        paxiAddress: isPaxiPickup(shipMethod) ? paxiAddress || undefined : undefined,
        addressText: needsDeliveryAddress(shipMethod)
          ? values.address.trim()
          : undefined,
        lines: lines.map((line) => ({
          sku: line.productId,
          size: line.size,
          qty: line.quantity,
        })),
      },
      submitStub: () => {
        const started = payment.submit({ itemCount: count, totalCents: total });
        if (started) setPending(true);
        return started;
      },
      saveSession: (session) => {
        try {
          window.sessionStorage.setItem(
            CHECKOUT_SESSION_KEY,
            serialiseCheckoutSession(session),
          );
        } catch {
          // Confirmation can still read ?ref= from PayFast return_url.
        }
      },
      clearCart: clear,
    });

    if (result.status === "stub") return;

    if (result.status === "error") {
      inFlight.current = false;
      setPending(false);
      setSubmitError(result.message);
    }
  };

  const showForm = lines.length > 0 || pending;

  return (
    <section id="checkout" className="chapter cm">
      <CommerceHead
        id="checkout-head"
        label={checkoutCopy.label}
        meta={checkoutCopy.sub}
        title={checkoutCopy.title}
      />

      <div className="wrap cm-main">
        {!showForm ? (
          <CartEmptyState variant="page" />
        ) : (
          <form className="cm-checkout" noValidate onSubmit={onSubmit}>
            <div className="cm-checkout__form">
              <section className="cm-block">
                <h2 className="lbl cm-block__label">
                  {checkoutCopy.contact}
                </h2>
                {CHECKOUT_FIELD_ORDER.filter(
                  (f) => f !== "address" && f !== "paxiCode",
                ).map(
                  (field) => (
                    <Field
                      key={field}
                      field={field}
                      type={
                        field === "email" ? "email" : field === "phone" ? "tel" : "text"
                      }
                      inputMode={
                        field === "email" ? "email" : field === "phone" ? "tel" : "text"
                      }
                      value={values[field]}
                      error={errors[field]}
                      errors={errors}
                      onChange={onFieldChange(field)}
                    />
                  ),
                )}
              </section>

              <section className="cm-block">
                <h2 className="lbl cm-block__label">
                  {checkoutCopy.delivery}
                </h2>
                <div
                  className="cm-options"
                  role="radiogroup"
                  aria-label={checkoutCopy.deliveryLegend}
                >
                  {checkoutCopy.shipMethods.map((opt) => (
                    <label
                      key={opt.id}
                      className="cm-option"
                      data-checked={opt.id === shipMethod || undefined}
                    >
                      <input
                        type="radio"
                        name={`${radioGroup}-delivery`}
                        value={opt.id}
                        checked={opt.id === shipMethod}
                        onChange={() => setShipMethod(opt.id)}
                      />
                      <span>
                        {opt.label} · {formatPrice(shippingCents(opt.id))}
                      </span>
                    </label>
                  ))}
                </div>
                {isPaxiPickup(shipMethod) ? (
                  <>
                    <PaxiLocator onPoint={onPaxiPoint} />
                    <Field
                      field="paxiCode"
                      type="text"
                      value={values.paxiCode}
                      error={errors.paxiCode}
                      errors={errors}
                      onChange={onFieldChange("paxiCode")}
                    />
                  </>
                ) : needsDeliveryAddress(shipMethod) ? (
                  <>
                    <Field
                      field="address"
                      type="text"
                      value={values.address}
                      error={errors.address}
                      errors={errors}
                      onChange={onFieldChange("address")}
                    />
                    {shipMethod === "PRIVATE_SHIP" ? (
                      <p className="lbl cm-note">{checkoutCopy.privateShipHint}</p>
                    ) : null}
                  </>
                ) : null}
              </section>

              <section className="cm-block">
                <h2 className="lbl cm-block__label">
                  {checkoutCopy.payment}
                </h2>
                <p className="lbl cm-note">{checkoutCopy.paymentNote}</p>
              </section>
            </div>

            <aside className="cm-checkout__summary" aria-label={checkoutCopy.summaryLabel}>
              <div className="cm-summary-head">
                <span className="lbl cm-block__label">{checkoutCopy.summaryLabel}</span>
                <span className="lbl">{checkoutCopy.items(count)}</span>
              </div>
              <ul className="cm-summary-lines">
                {lines.map((line) => (
                  <li key={line.lineId}>
                    <span>
                      <span className="cm-summary-lines__title">
                        {line.title.toLowerCase()}
                      </span>
                      <span className="cm-summary-lines__detail">
                        {cartCopy.lineDetail(line.colourway, line.size)} ×{" "}
                        {line.quantity}
                      </span>
                    </span>
                    <span>{formatPrice(line.unitPriceCents * line.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="cart-totals__row">
                <span className="lbl lbl--sand">{cartCopy.subtotal}</span>
                <span className="cm-summary-value">{formatPrice(subtotalCents)}</span>
              </div>
              <div className="cart-totals__row">
                <span className="lbl">{checkoutCopy.deliveryRow}</span>
                <span className="cm-summary-value">
                  {formatPrice(deliveryCents)}
                </span>
              </div>
              <div className="cart-totals__row cm-total">
                <span className="lbl lbl--sand">{checkoutCopy.totalRow}</span>
                <span className="cart-totals__value">{formatPrice(total)}</span>
              </div>

              <button
                type="submit"
                className="btn btn--clay cm-cta cm-cta--stacked"
                aria-disabled={pending || undefined}
                aria-busy={pending || undefined}
              >
                <span className="cm-cta__stack" data-active={!pending || undefined}>
                  {checkoutCopy.pay}
                </span>
                <span className="cm-cta__stack" data-active={pending || undefined}>
                  {checkoutCopy.processing}
                </span>
              </button>
              {submitError ? (
                <p className="cm-field__error" role="alert">
                  {submitError}
                </p>
              ) : null}
              {liveApi ? (
                <p className="lbl cm-note cm-pay-note">
                  {checkoutCopy.payNoteLead}{" "}
                  {checkoutCopy.payNoteLinks.map((link, index) => (
                    <span key={link.href}>
                      {index > 0 ? (index < checkoutCopy.payNoteLinks.length - 1 ? ", " : ", and ") : ""}
                      <Link className="cm-pay-note__link" href={link.href}>
                        {link.label}
                      </Link>
                    </span>
                  ))}
                  .
                </p>
              ) : (
                <p className="lbl cm-note">{checkoutCopy.stubNote}</p>
              )}
              <div className="sr-only" role="status" aria-live="polite">
                {pending ? checkoutCopy.processing : ""}
              </div>
            </aside>
          </form>
        )}
      </div>
    </section>
  );
}
