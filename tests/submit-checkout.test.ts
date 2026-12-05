import { describe, expect, it, vi } from "vitest";
import { checkoutCopy } from "@/lib/copy";
import {
  CheckoutApiError,
  type CheckoutApiRequest,
} from "@/lib/v4/checkout-api";
import { isPayfastProcessUrl } from "@/lib/v4/payfast";
import { submitCheckoutPayment } from "@/lib/v4/submit-checkout";

const request: CheckoutApiRequest = {
  name: "Ayanda",
  email: "a@b.co",
  phone: "0821234567",
  shipMethod: "PAXI_COLLECT",
  paxiCode: "PEP1",
  lines: [{ sku: "express-dispatch-black", size: "M", qty: 1 }],
};

const allowListedUrl = "https://sandbox.payfast.co.za/eng/process";

describe("submitCheckoutPayment", () => {
  it("live false calls submitStub and does not call fetch", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const submitStub = vi.fn(() => true);
    const saveSession = vi.fn();
    const clearCart = vi.fn();
    const submitForm = vi.fn();
    const postCheckoutFn = vi.fn();

    const result = await submitCheckoutPayment({
      live: false,
      request,
      submitStub,
      saveSession,
      clearCart,
      submitForm,
      postCheckoutFn,
    });

    expect(result).toEqual({ status: "stub" });
    expect(submitStub).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(postCheckoutFn).not.toHaveBeenCalled();
    expect(saveSession).not.toHaveBeenCalled();
    expect(clearCart).not.toHaveBeenCalled();
    expect(submitForm).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("live true posts checkout, saves session, clears cart, and submits allow-listed PayFast", async () => {
    const postCheckoutFn = vi.fn(async () => ({
      ref: "SWAG-ABC123",
      redirectUrl: allowListedUrl,
      vendorFields: { amount: "410.00" },
    }));
    const saveSession = vi.fn();
    const clearCart = vi.fn();
    const submitForm = vi.fn();
    const submitStub = vi.fn(() => true);

    const result = await submitCheckoutPayment({
      live: true,
      request,
      submitStub,
      saveSession,
      clearCart,
      submitForm,
      postCheckoutFn,
    });

    expect(result).toEqual({ status: "redirected" });
    expect(postCheckoutFn).toHaveBeenCalledOnce();
    expect(postCheckoutFn).toHaveBeenCalledWith(request);
    expect(saveSession).toHaveBeenCalledWith({
      ref: "SWAG-ABC123",
      email: "a@b.co",
    });
    expect(clearCart).toHaveBeenCalledOnce();
    expect(isPayfastProcessUrl(allowListedUrl)).toBe(true);
    expect(submitForm).toHaveBeenCalledWith(allowListedUrl, {
      amount: "410.00",
    });
    expect(submitStub).not.toHaveBeenCalled();
    expect(saveSession.mock.invocationCallOrder[0]).toBeLessThan(
      clearCart.mock.invocationCallOrder[0]!,
    );
    expect(clearCart.mock.invocationCallOrder[0]).toBeLessThan(
      submitForm.mock.invocationCallOrder[0]!,
    );
  });

  it("rejects a non-allow-listed PayFast url without touching the document", async () => {
    const saveSession = vi.fn();
    const clearCart = vi.fn();
    const result = await submitCheckoutPayment({
      live: true,
      request,
      submitStub: vi.fn(() => true),
      saveSession,
      clearCart,
      postCheckoutFn: async () => ({
        ref: "SWAG-ABC123",
        redirectUrl: "https://evil.example/eng/process",
        vendorFields: { amount: "410.00" },
      }),
    });

    expect(isPayfastProcessUrl("https://evil.example/eng/process")).toBe(false);
    expect(result).toEqual({
      status: "error",
      message: checkoutCopy.submitError,
    });
    expect(saveSession).toHaveBeenCalledOnce();
    expect(clearCart).toHaveBeenCalledOnce();
  });

  it("surfaces the CheckoutApiError message from a rejected postCheckout", async () => {
    const saveSession = vi.fn();
    const clearCart = vi.fn();
    const submitForm = vi.fn();
    const result = await submitCheckoutPayment({
      live: true,
      request,
      submitStub: vi.fn(() => true),
      saveSession,
      clearCart,
      submitForm,
      postCheckoutFn: async () => {
        throw new CheckoutApiError("paxi_code is required");
      },
    });

    expect(result).toEqual({
      status: "error",
      message: "paxi_code is required",
    });
    expect(saveSession).not.toHaveBeenCalled();
    expect(clearCart).not.toHaveBeenCalled();
    expect(submitForm).not.toHaveBeenCalled();
  });
});
