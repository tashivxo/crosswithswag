import { checkoutCopy } from "@/lib/copy";
import {
  CheckoutApiError,
  postCheckout,
  type CheckoutApiRequest,
  type CheckoutApiResponse,
} from "@/lib/v4/checkout-api";
import { submitPayfastForm } from "@/lib/v4/payfast";

export type SubmitCheckoutPaymentInput = {
  live: boolean;
  request: CheckoutApiRequest;
  submitStub: () => boolean;
  saveSession: (session: { ref: string; email: string }) => void;
  clearCart: () => void;
  submitForm?: (
    redirectUrl: string,
    vendorFields: Record<string, string>,
  ) => void;
  postCheckoutFn?: (
    payload: CheckoutApiRequest,
  ) => Promise<CheckoutApiResponse>;
};

export type SubmitCheckoutPaymentResult =
  | { status: "stub" | "redirected" }
  | { status: "error"; message: string };

export async function submitCheckoutPayment(
  input: SubmitCheckoutPaymentInput,
): Promise<SubmitCheckoutPaymentResult> {
  if (!input.live) {
    input.submitStub();
    return { status: "stub" };
  }

  const checkout = input.postCheckoutFn ?? postCheckout;
  const submitForm = input.submitForm ?? submitPayfastForm;

  try {
    const result = await checkout(input.request);
    input.saveSession({ ref: result.ref, email: input.request.email });
    input.clearCart();
    submitForm(result.redirectUrl, result.vendorFields);
    return { status: "redirected" };
  } catch (err) {
    return {
      status: "error",
      message:
        err instanceof CheckoutApiError
          ? err.message
          : checkoutCopy.submitError,
    };
  }
}
