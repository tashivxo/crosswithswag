"use client";

import { useRouter } from "next/navigation";
import {
  CartEmptyState,
  CartLineList,
  CartTotalsBlock,
} from "@/components/v4/cart/CartUi";
import { CommerceHead } from "@/components/v4/chapters/CommerceHead";
import { cartCopy } from "@/lib/copy";
import { useCart } from "@/lib/v4/cart/CartProvider";

export function CartChapter() {
  const router = useRouter();
  const { lines, count, subtotalCents, removeLine, setQuantity } = useCart();

  const keepShopping = () => {
    if (window.history.length > 1) router.back();
    else router.push("/#shop");
  };

  return (
    <section id="cart" className="chapter cm">
      <CommerceHead
        id="cart-head"
        label={cartCopy.label}
        meta={cartCopy.count(count)}
        title={cartCopy.title}
      />

      <div className="wrap cm-main">
        {lines.length === 0 ? (
          <CartEmptyState variant="page" />
        ) : (
          <div className="cart-page">
            <CartLineList
              lines={lines}
              variant="page"
              onRemove={removeLine}
              onSetQuantity={setQuantity}
            />
            <aside className="cart-page__totals">
              <CartTotalsBlock subtotalCents={subtotalCents} />
              <button
                type="button"
                className="cart-link"
                onClick={keepShopping}
              >
                {cartCopy.keepShopping}
              </button>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
