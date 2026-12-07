import { describe, expect, it } from "vitest";
import { atcPoliteLiveAnnouncement } from "@/lib/v4/cart/atc-polite-live";
import { productPage } from "@/lib/copy";

describe("atcPoliteLiveAnnouncement (PDP polite live region)", () => {
  const labels = { adding: productPage.adding, added: productPage.added };

  it("announces added while locked in added phase even when feedback is inactive (colourway changed)", () => {
    expect(
      atcPoliteLiveAnnouncement({
        phase: "added",
        isLocked: true,
        canAdd: true,
        ...labels,
      }),
    ).toBe(productPage.added);
  });

  it("announces adding during the adding phase lock", () => {
    expect(
      atcPoliteLiveAnnouncement({
        phase: "adding",
        isLocked: true,
        canAdd: true,
        ...labels,
      }),
    ).toBe(productPage.adding);
  });

  it("is silent when the lock has cleared", () => {
    expect(
      atcPoliteLiveAnnouncement({
        phase: "idle",
        isLocked: false,
        canAdd: true,
        ...labels,
      }),
    ).toBe("");
  });

  it("is silent while locked when size is required and canAdd is false", () => {
    expect(
      atcPoliteLiveAnnouncement({
        phase: "added",
        isLocked: true,
        canAdd: false,
        ...labels,
      }),
    ).toBe("");
  });
});