# Paxi map scroll lock design

## Problem

Lenis smooth wheel and the embedded `map.paxi.co.za` iframe both capture the wheel on `/checkout`, so neither the page nor the map feels in control (same as the earlier Spotify embeds).

## Decision

Copy the `SpotifyEmbed` click-to-use pattern into `PaxiLocator` only. No shared component, no playlist changes.

- Inactive: invisible full-size gate over the iframe; wheel scrolls checkout.
- Activate: click, Enter or Space on the gate. Gate unmounts, `getLenis()?.stop()`, `data-lenis-prevent` on the wrap, iframe `tabIndex=0`.
- Deactivate: `pointerleave` on the wrap restores `getLenis()?.start()` and the gate.
- Effect cleanup always restarts Lenis (unmounting on delivery change cannot leave scroll stopped).
- Hint copy, external map link and `postMessage` store-code capture are unchanged and stay outside the wrap.
- No visible overlay, no copy change, no Escape handler.

## Files

- `components/v4/checkout/PaxiLocator.tsx`
- `app/globals.css`: `.cm-paxi__embed`, `.cm-paxi__gate`, `.cm-paxi__embed.is-active` (checkout-owned, not `.fp-embed`). `.cm-paxi__map` keeps `min(800px, 70dvh)`.

## Verification

`npm run lint`, `npm run build`, manual check on `/checkout` with a Paxi delivery method.
