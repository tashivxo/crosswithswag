// SWAG V3 — copy source of truth (Marcus engineering handoff + swag-site.html)

export const meta = {
  brand: "CROSS WITH SWAG",
  title: "CROSS WITH SWAG — Wearable Editions",
  description:
    "CROSS WITH SWAG (swag.) is a Cape Town label of wearable editions. Each edition is a garment, a campaign image, and a framed print — conceived, released, and permanently closed. @crosswithswag",
  ogTitle: "CROSS WITH SWAG — Wearable Editions",
} as const;

export const site = {
  handle: "@crosswithswag",
  instagramUrl: "https://www.instagram.com/crosswithswag/",
  email: "support@crosswithswag.co.za",
  location: "cape town",
  year: "2026",
};

export const home = {
  editionLabel: "[ EDITION 001 — KLOOFSTREETNIGHTS ]",
  est: "CAPE TOWN — EST. 2026",
  heroMark: [
    { text: "CROSS" },
    { text: "WITH", clay: true },
    { text: "SWAG" },
  ] as const,
  wearableLabel: "[ WEARABLE EDITIONS ]",
  intro:
    "each edition is one thought held in three objects. a garment. a campaign image. a framed print. conceived, released, and permanently closed.",
  ticker: [
    "edition 001 — kloofstreetnights — live",
    "we owe nothing to anyone",
    "no repeats — no reissues",
    "garment — campaign image — framed print",
    "we stop explaining — we start being",
    "six editions — one thought each",
  ],
  currentEdition: {
    title: "kloofstreetnights",
    lines: [
      "worn after the lights go down and before anyone's watching.",
      "heavy fabric. long shadows. the hours between leaving and arriving.",
      "two colourways, one night. from after hours to first light.",
    ],
  },
  structure: [
    {
      numeral: "[ i ]",
      title: "the garment",
      body: "heavyweight. single-colour screen print. made to be worn, not displayed.",
    },
    {
      numeral: "[ ii ]",
      title: "the campaign image",
      body: "the edition's world, fixed. the record of what it felt like.",
    },
    {
      numeral: "[ iii ]",
      title: "the framed print",
      body: "the campaign image as a physical art object. same world, different weight.",
    },
  ],
  manifestoTeaser: {
    display: ["OWE", "NOTHING."],
    lines: [
      "We owe nothing to anyone. We stop explaining. We stop convincing. We start being.",
      "We occupy the space of those who have already accepted themselves.",
    ],
    orb: "swag. is not a performance; it is the radical act of refusing to fragment yourself.",
  },
  whatIsSwag: {
    intro:
      "Swag is not an attitude. It is becoming whole. It takes what broke you and reconstructs something stronger.",
    dense: [
      "Represents your internal authority",
      "Upholds truth without hesitation",
      "Refuses to negotiate what is essential to you",
      "Is daily practice. Is consistency.",
      "Has density. Does not fragment.",
      "Alchemises pain. Uses ruptures to reconstruct.",
      "Has weight. Embodies a new internal movement.",
      "Simply is.",
    ],
  },
  archiveTeaser: {
    display: ["EVERY EDITION", "CLOSES."],
    body: [
      "every edition closes the moment it opens. no repeats, no reissues.",
      "we're not chasing scale. we're chasing depth.",
    ],
  },
  waitlist: {
    title: ["JOIN", "THE LIST"],
    body: "first access to each edition. one message when an edition opens. nothing else.",
    note: "email and whatsapp waitlist. no paid advertising. no hype.",
  },
  closer: {
    label: "[ nothing owing ]",
    display: ["CROSS", "WITH", "SWAG"],
  },
};

export const landing = {
  hero: {
    srTitle: "CROSS WITH SWAG",
    standardLabel: "standard edition — out now",
    shopCta: "shop the standard edition ↓",
    enterCta: "enter the site →",
    meta: "wearable editions + a space",
  },
  shop: {
    barLabel: "[ 01 — shop ]",
    barStatus: (total: number) =>
      `standard edition — ${total} shirts — out now`,
    title: "standard edition",
    lede: "nine shirts, 220gsm, 100% cotton. a homage to streetwear and the y2k era. always open.",
    specLabel: "[ the shirt ]",
    specCopy: "adult unisex, crew neck, short sleeve.",
    sizesNote: "sizes s to 3xl.",
    steps: "pick a size → add → pay. no account needed.",
    deliveryNote:
      "item price excludes delivery. paxi economy R60 · speed R110 · door-to-door R120 · private ship R0, chosen at checkout.",
  },
};

export const productPage = {
  selectSize: "select a size",
  sizeHint: "choose a size to add this shirt to your cart.",
  soldOutSuffix: "sold out",
  soldOutIn: (size: string) => `sold out in ${size}`,
  addToCart: "add to cart →",
  adding: "adding…",
  added: "added",
  notFound: "product not found.",
  kicker: (index: string, total: string) => `[ shirt ${index} of ${total} ]`,
  badge: "open year round",
  crumbAll: "all shirts",
  priceNote: "prices in zar — delivery extra",
  description:
    "a homage to streetwear and the y2k era. printed to order, packed\u00a0by\u00a0hand.",
  colourwayLabel: "colourway",
  sizeLabel: "[ size ]",
  sizeGuide: "size guide →",
  notes: {
    open: "open year round — out now",
    delivery:
      "item price excludes delivery. paxi economy R60 · speed R110 · door-to-door R120 · private ship R0, chosen at checkout.",
    guest: "guest checkout — no account needed",
  },
  relatedLabel: "[ 02 — more from the standard edition ]",
  relatedAll: "all nine →",
  notify: {
    body: (size: string) =>
      `${size} is sold out. leave your email and we will tell you when it is back.`,
    emailLabel: "Email for restock notification",
    placeholder: "your email",
    submit: "notify me →",
    sent: "received — we will be in touch.",
    invalid: "enter a valid email.",
  },
  make: {
    label: "[ 03 — specification ]",
    title: ["THE", "MAKE."],
  },
  director: {
    label: "[ a message from the director ]",
    note: "[ director note — written per edition, signed. frozen on the archive record once the edition closes. ]",
    name: "— the.director",
    edition: "standard edition",
  },
  sizeGuidePopup: {
    label: "[ SIZE GUIDE ]",
    close: "[ CLOSE ]",
    closeMobile: "CLOSE ✕",
    headline: "FIND YOUR\nFIT.",
    intro:
      "standard edition tee — 220gsm combed cotton, regular unisex cut. sizes s to 3xl.",
    chartLabel: "[ 01 — GARMENT MEASUREMENTS · CM + IN ]",
    chartLabelMobile: "[ 01 — MEASUREMENTS · CM + IN ]",
    columns: ["SIZE", "HALF-CHEST", "BODY LENGTH", "SLEEVE"],
    columnsMobile: ["SIZE", "CHEST", "LENGTH", "SLEEVE"],
    tableNote:
      "flat garment measurements, seam to seam. allow ±1.5 cm across production batches. between two sizes? take the larger for a relaxed drape.",
    measureLabel: "[ 02 — HOW TO MEASURE ]",
    measureIntro:
      "measure a tee you already own — it is more accurate than measuring your body. lay it flat and smooth it out.",
    steps: [
      {
        mark: "A",
        title: "HALF-CHEST",
        body: "straight across, armpit seam to armpit seam, 1 cm below the armhole.",
      },
      {
        mark: "B",
        title: "BODY LENGTH",
        body: "highest point of the shoulder, next to the collar, straight down to the bottom hem.",
      },
      {
        mark: "C",
        title: "SLEEVE LENGTH",
        body: "from the shoulder seam down to the cuff edge.",
      },
    ],
    fitLabel: "[ 03 — FIT + CARE ]",
    fitRows: [
      {
        label: "FIT",
        value:
          "regular unisex cut — true to size, holds its shape without clinging.",
      },
      {
        label: "BETWEEN SIZES",
        value:
          "take your usual size for a clean everyday fit, or size up one for a looser drape.",
      },
      {
        label: "MODEL",
        value: "[ height · chest · size worn — to confirm ]",
      },
      {
        label: "CARE",
        value:
          "wash cold (30°c) inside out · line dry in the shade · cool iron on the reverse, never over the print.",
      },
    ],
    help: "still unsure? message us your height and usual size and we will help you pick.",
    messageUs: "MESSAGE US →",
    backToProduct: "BACK TO PRODUCT",
    messageUsHref: "mailto:support@crosswithswag.co.za",
  },
};

/**
 * Commerce routes (/cart, /checkout, /order/confirmed) and the cart drawer.
 * Strings under "existing" were already live copy and are kept verbatim.
 * Strings marked NEW were written for the V4.1 commerce phase and need Marcus's sign-off.
 */
export const cartCopy = {
  label: "[ cart ]",
  count: (n: number) => `standard edition — ${n} shirt${n === 1 ? "" : "s"}`,
  title: "selected objects.",
  lineDetail: (colourway: string, size: string) =>
    `standard edition · ${colourway} · size ${size}`,
  soldOutLine: (size: string) => `sold out in ${size} — still in your cart`,
  remove: "remove",
  keepShopping: "keep shopping",
  subtotal: "subtotal",
  delivery: "delivery",
  deliveryNote: "chosen at checkout",
  note: "item prices exclude delivery. paxi economy R60 · speed R110 · door-to-door R120 · private ship R0.",
  checkout: "continue to checkout →",
  empty: {
    lead: "nothing in here yet.",
    body: "the standard edition is always open.",
    cta: "shop the standard edition →",
  },
  drawer: {
    title: (n: number) => `[ cart — ${n} ]`,
    close: "close",
    closeLabel: "Close cart",
  },
  /** NEW: accessible names and polite live-region announcements. */
  a11y: {
    decrease: (title: string, colourway: string, size: string) =>
      `Decrease quantity for ${title}, ${colourway}, size ${size}`,
    increase: (title: string, colourway: string, size: string) =>
      `Increase quantity for ${title}, ${colourway}, size ${size}`,
    removeLabel: (title: string, colourway: string, size: string) =>
      `Remove ${title}, ${colourway}, size ${size} from cart`,
    quantity: (n: number) => `Quantity ${n}`,
    removed: (title: string, colourway: string, size: string, remaining: number) =>
      `${title}, ${colourway}, size ${size} removed. ${
        remaining === 0
          ? "Your cart is empty."
          : `${remaining} item${remaining === 1 ? "" : "s"} in your cart.`
      }`,
    quantityChanged: (title: string, size: string, quantity: number) =>
      `${title}, size ${size}: quantity ${quantity}.`,
  },
};

export const checkoutCopy = {
  label: "[ checkout ]",
  sub: "guest checkout — no account needed",
  title: "checkout.",
  contact: "[ 01 — contact ]",
  delivery: "[ 02 — delivery ]",
  payment: "[ 03 — payment ]",
  paymentNote:
    "card and instant eft happen on payfast. this site never sees card numbers. an order is paid when payfast notifies us, not when you land back here.",
  items: (n: number) => `${n} item${n === 1 ? "" : "s"} · delivery extra`,
  pay: "pay →",
  processing: "processing…",
  stubNote: "api is not configured — this will not charge.",
  payNoteLead: "you will leave the site to pay on payfast. by paying you agree to our",
  payNoteLinks: [
    { label: "terms", href: "/terms" },
    { label: "shipping", href: "/shipping" },
    { label: "refunds", href: "/refunds" },
    { label: "privacy", href: "/privacy" },
  ],
  submitError: "checkout failed. try again.",
  summaryLabel: "[ your order ]",
  deliveryRow: "delivery",
  totalRow: "total",
  shipMethods: [
    {
      id: "PAXI_ECONOMY" as const,
      label: "paxi economy — 7 to 9 business days, pep collect",
    },
    {
      id: "PAXI_SPEED" as const,
      label: "paxi speed — 3 to 5 business days, pep collect",
    },
    {
      id: "PAXI_DOOR" as const,
      label: "door-to-door — delivery to your address",
    },
    {
      id: "PRIVATE_SHIP" as const,
      label: "private ship — cape town hand-over or uber connect",
    },
  ],
  paxiHint:
    "pick a pep point in the map. if the code does not fill, type it below.",
  paxiMapLink: "open the paxi map →",
  privateShipHint:
    "checkout shows R0. an uber connect courier fare is not charged on this site. we email to confirm delivery before we dispatch.",
  fields: {
    name: { label: "full name", autoComplete: "name" },
    email: { label: "email", autoComplete: "email" },
    phone: { label: "phone", autoComplete: "tel" },
    paxiCode: { label: "paxi store code", autoComplete: "off" },
    address: {
      label: "delivery address",
      autoComplete: "street-address",
    },
  },
  deliveryLegend: "delivery option",
  errors: {
    name: "enter your full name.",
    email: "enter a valid email.",
    phone: "enter a phone number with at least 10 digits.",
    address: "enter a delivery address.",
    paxiCode: "enter a paxi store code.",
  },
};

export const orderConfirmedCopy = {
  label: "[ order ]",
  state: "received",
  waiting: "waiting for payment",
  paid: "paid",
  title: "order received.",
  body: "thank you. if payfast is still settling, this number stays. we email when the order is paid.",
  refundsLead: "change of mind, faults, and cancellations are in our",
  refundsLink: { label: "refunds policy", href: "/refunds" },
  cta: "back to the shop →",
  numberLabel: "order number",
};

export const current = {
  editionLabel: "[ edition 001 ]",
  title: "kloofstreetnights",
  lines: [
    "worn after the lights go down and before anyone's watching.",
    "heavy fabric. long shadows. the hours between leaving and arriving.",
  ],
  intake: "no store. orders go through the form.",
  orderCue: "opens in a new tab",
  orderUrl: "https://form.jotform.com/crosswithswag/order-kloofstreetnights",
  orderSubject: "kloofstreetnights",
  clothesRightLabel: "8 looks / 8 prints",
  colourwayNote:
    "hex codes are targets, not finals. pantone / swatch match required before print.",
  spec: [
    { label: "front print", value: "A6 — chest hit" },
    { label: "back print", value: "A4 landscape — 297mm" },
    { label: "print colour", value: "muted sand #D6D1C4 — single colour screen print" },
    { label: "silhouette", value: "heavyweight, boxy" },
    { label: "garments", value: "hoodie / sweater / t-shirt" },
    { label: "edition status", value: "closes permanently — no reissue" },
    { label: "despatch", value: "paxi — economy & speed" },
  ],
  directorNote: {
    lines: [
      "this is not a season. it is a night.",
      "it opens once. it closes once. what you carry out of it is yours, and it will not be made again.",
    ],
    signOff: "— the.director",
    edition: "kloofstreetnights",
  },
};

// NEW: /archive copy from Figma 21:964 (verbatim, dashes kept). The gallery head's right label in Figma reads
// "12 FRAMES — UPLOAD IN ORDER", a designer note; it is shortened to "12 FRAMES". The director note is a
// placeholder in Figma and stays one until Marcus writes it.
export const archive = {
  label: "[ archive ]",
  labelRight: "EVERY EDITION CLOSES",
  display: "THE ARCHIVE.",
  index: {
    head: { left: "[ 01 — the editions ]", right: "SIX NAMED — ONE CLOSED" },
    rows: [
      {
        number: "001",
        name: "kloofstreetnights",
        desc: "two colourways, one night. after hours to first light.",
        state: "CLOSED",
        href: "#edition-001",
      },
      {
        number: "002",
        name: "crosswithswag — standard edition",
        desc: "a homage to streetwear and the y2k era.",
        state: "OUT NOW",
        href: "/current",
        current: true,
      },
      { number: "003", name: "atm", desc: "all that matters.", state: "IN DEVELOPMENT" },
      { number: "004", name: "octane", desc: "—", state: "IN DEVELOPMENT" },
      {
        number: "005",
        name: "mountain eater red",
        desc: "second edition. red colourway.",
        state: "IN DEVELOPMENT",
      },
      { number: "006", name: "courtside club culture", desc: "—", state: "IN DEVELOPMENT" },
    ],
    note: "edition 002 is the standard edition: always open, out now. editions 003–006 are unreleased. names are locked; dates are not announced.",
  },
  record: {
    head: { left: "[ 02 — edition 001 ]", right: "CLOSED — NO REISSUE" },
    title: "kloofstreetnights",
    thesis: "two colourways, one night. after hours to first light.",
    table: [
      { label: "STATE", value: "closed — no reissue" },
      { label: "COLOURWAYS", value: "two" },
      { label: "OBJECTS", value: "garment · campaign image · framed print" },
      { label: "GARMENTS", value: "hoodie / crewneck / t-shirt" },
      { label: "RELEASED", value: "september 2026" },
    ],
  },
  gallery: {
    head: { left: "[ 03 — gallery · edition 001 ]", right: "12 FRAMES" },
    setLabel: "more photographs from edition 001",
  },
  director: {
    label: "[ a message from the director ]",
    body: "[ director note — written per edition, signed. frozen on the archive record once the edition closes. ]",
    signOff: "— the.director",
    edition: "kloofstreetnights",
  },
  cta: {
    body: "this edition is closed. the standard edition is always open.",
    link: "SHOP THE STANDARD EDITION →",
    href: "/#shop",
  },
};

export const manifesto = {
  display: ["OWE", "NOTHING."],
  lines: [
    "We owe nothing to anyone. We stop explaining. We stop convincing. We start being.",
    "We occupy the space of those who have already accepted themselves.",
  ],
  orb: "swag. is not a performance; it is the radical act of refusing to fragment yourself.",
  homeForIndividuals: {
    label: "does not seek permission to exist",
    dense: [
      "Is rebellion",
      "Is resilience",
      "Is revolutionary",
      "Emanates presence",
      "Does not beg to be understood",
      "Does not convince",
      "Liberates",
    ],
    closing: "Speaks to be true, not approved. Says come as you are. Simply is.",
  },
  wound: {
    lines: [
      "it starts with the wound. the disconnection from yourself.",
      "we learned to need approval before we'd believe what we felt. to control how we were seen just to belong.",
      "swag is not an attitude. it is becoming whole. it takes what broke you and reconstructs something stronger.",
      "it sets boundaries without raising a voice. it does not fight. it does not explain.",
      "it simply does not need approval to exist.",
    ],
    signOff: "— the.director",
    edition: "kloofstreetnights",
    imageTag: "the carrier, not the spectator",
  },
  authenticExpression: {
    display: ["AUTHENTIC", "EXPRESSION."],
    lines: [
      "authenticity needs no gallery, no jury, no permission.",
      "it decides how the fabric falls. what it's made of. what it weighs.",
      "nothing about this edition asked to be approved.",
      "we don't dress the spectator. we dress the carrier.",
      "swag is not an accessory. it's what's left once you stop performing.",
      "no explanation. no permission. just presence.",
      "simply is.",
    ],
  },
  authority: {
    dense: home.whatIsSwag.dense,
    closing: "Commands respect without raising a voice. Communicates integrity.",
  },
  full: {
    label: "[ THE MANIFESTO ]",
    paragraphs: [
      'Swag is not a performance. Swag is individuation. It is the radical act of refusing to fragment yourself to please others. It is the internal authority that says, "I am here," without asking for permission to exist.',
      "We do not wear our hearts on our sleeves for consumption; we carry the truth on our backs. We understand that resilience is not just survival; it is alchemy. We use the ruptures of our past to reconstruct a stronger self. We welcome the pain, because we know the process of becoming whole begins there.",
      "This is a silent revolution. It does not scream to be heard. It commands respect without raising a voice. It creates a stone wall against the noise, not as punishment, but as liberation.",
      "We owe nothing to anyone. We stop explaining. We stop convincing. We start being. We occupy the space of those who have already accepted themselves.",
      "Swag has weight. Swag has density. Swag is integrity. It is the consistent refusal to negotiate what is essential.",
    ],
  },
  closer: {
    label: "[ the wearer ]",
    display: ["SILENT", "WARRIOR"],
  },
};

// V4.1 /space gallery home — Figma 398:1268 / original 21:24.
export const spacePage = {
  hero: {
    editionLabel: "[ STANDARD EDITION — OUT NOW ]",
    est: "CAPE TOWN — EST. 2026",
    display: ["CROSS", "WITH", "SWAG"],
    wearableLabel: "[ MORE THAN CLOTHES ]",
    intro:
      "swag is not just clothes. a standard edition, always open. parties. recorded sessions. artist spotlights. and editions that close once.",
    links: [
      { label: "THE STANDARD EDITION", href: "/#shop" },
      { label: "THE ARCHIVE", href: "/archive" },
    ],
  },
  standard: {
    label: "[ 01 — THE STANDARD EDITION ]",
    title: "standard edition",
    body: "a homage to streetwear and the y2k era. always open. out now.",
    range: "SEE THE RANGE",
    shop: "SHOP THE STANDARD EDITION →",
    image: {
      src: "/assets/v4/space/standard-edition-lockups.png",
      alt: "standard edition lockups — cross, oval swag, stacked cross with swag, swag department",
    },
  },
  space: {
    label: "[ 02 — THE SPACE ]",
    right: "PARTIES — SESSIONS — SPOTLIGHTS",
  },
  objects: [
    {
      numeral: "[ I ]",
      title: "SWAG.BASH",
      body: "the parties. a room for people done performing. hosted by swag.",
    },
    {
      numeral: "[ II ]",
      title: "BOILER ROOM SESSIONS",
      body: "recorded sessions, filmed in the room. the sound of the space, kept.",
    },
    {
      numeral: "[ III ]",
      title: "ARTIST SPOTLIGHTS",
      body: "the artists we listen to, one at a time. given the room and the night.",
    },
  ],
  editions: {
    label: "[ 03 — THE EDITIONS ]",
    right: "THREE OBJECTS — ONE THOUGHT",
    objects: home.structure,
  },
  manifesto: {
    label: "[ 04 — THE MANIFESTO ]",
    display: ["OWE", "NOTHING."],
    lines: [
      "We owe nothing to anyone. We stop explaining. We stop convincing. We start being.",
      "We occupy the space of those who have already accepted themselves.",
    ],
    cta: "READ THE MANIFESTO",
  },
  authority: {
    label: "[ 05 — AUTHORITY ]",
    display: ["WHAT IS", "SWAG?"],
    intro: home.whatIsSwag.intro,
    dense: home.whatIsSwag.dense,
  },
  archive: {
    label: "[ 06 — THE ARCHIVE ]",
    cta: "ENTER GALLERY →",
    editionsLabel: "[ 07 — THE ARCHIVE ]",
    editionsCta: "ALL EDITIONS →",
    display: ["EVERY EDITION", "CLOSES."],
    body:
      "every edition closes the moment it opens. no repeats, no reissues. the standard edition never closes. we're not chasing scale. we're chasing depth.",
    rows: [
      { number: "001", name: "kloofstreetnights", desc: "two colourways, one night. after hours to first light.", state: "CLOSED" },
      { number: "002", name: "crosswithswag — standard edition", desc: "a homage to streetwear and the y2k era.", state: "OUT NOW" },
      { number: "003", name: "atm", desc: "all that matters.", state: "IN DEVELOPMENT" },
      { number: "004", name: "octane", desc: "—", state: "IN DEVELOPMENT" },
      { number: "005", name: "mountain eater red", desc: "second edition. red colourway.", state: "IN DEVELOPMENT" },
      { number: "006", name: "courtside club culture", desc: "—", state: "IN DEVELOPMENT" },
    ],
    note:
      "edition 002 is the standard edition: always open, out now. editions 003–006 are unreleased. names are locked; dates are not announced.",
  },
  list: {
    label: "[ 08 — THE LIST ]",
    title: ["JOIN", "THE LIST"],
    body: "first access to each drop. the standard edition, swag.bash, the sessions. nothing else.",
    note: "email and whatsapp waitlist. no paid advertising. no hype.",
  },
  closer: {
    label: "[ NOTHING OWING ]",
    display: ["CROSS", "WITH", "SWAG"],
  },
  playlistPopup: {
    label: "[ NEW — PLAYLISTS ]",
    close: "[ CLOSE ]",
    display: "SOUND COMES FIRST.",
    lede: "three playlists for three moments. free to save, always open.",
    seeAll: "SEE ALL THREE PLAYLISTS →",
    notNow: "NOT NOW",
    listen: "LISTEN →",
    rows: [
      { slug: "stepwithswag" as const, name: "STEP" },
      { slug: "dalawithswag" as const, name: "DALA" },
      { slug: "freefallwithswag" as const, name: "FREEFALL" },
    ],
  },
};

// NEW: "open the set" interaction (no Figma frame). Extra photographs sit behind it.
export const imageSetCopy = {
  open: "open the set",
  close: "close the set",
  region: "more photographs from the set",
};

// NEW (Figma 21:752): display breaks over three lines and the sign-off line is "@crosswithswag".
export const contact = {
  display: ["NO", "PERMISSION", "NEEDED."],
  intro:
    "one inbox. orders, collaborations, everything. we don't need a storefront to sell you something true.",
  cards: [
    {
      numeral: "[ 01 ]",
      title: ["everything", "comes here"],
      body: "orders, collaborations, stockists, press. one inbox. we answer what matters.",
      href: `mailto:${site.email}`,
      go: `${site.email} →`,
    },
    {
      numeral: "[ 02 ]",
      title: ["this lives at", "@crosswithswag"],
      body: "the edition is announced there first. nowhere else.",
      href: site.instagramUrl,
      go: "instagram →",
      external: true,
    },
  ],
  waitlist: {
    title: ["FIRST", "ACCESS."],
    body: "one message when an edition opens. nothing else. no paid advertising, no hype.",
    note: "email + whatsapp waitlist",
  },
  signOff: {
    lines: [
      "we're not chasing scale. we're chasing depth.",
      "so here is the invitation —",
    ],
    signOff: "— the.director",
    edition: "@crosswithswag",
  },
};

// NEW: /playlists copy from Figma 21:23 frame 265:262 (verbatim, dashes kept). Display type is uppercased in CSS.
export const playlistsPage = {
  label: "[ playlists ]",
  display: ["SOUND", "COMES", "FIRST."],
  curatedBy: "CURATED BY",
  intro:
    "the playlists came before the clothes. three moments, three playlists. free to save, always open.",
  channels: [
    {
      slug: "stepwithswag",
      numeral: "[ 01 ]",
      title: ["STEP.", "GOING OUT"],
      body: "confident, pregame, hot club energy. amapiano, afrobeats, gqom, hip hop.",
      jump: "JUMP TO STEP. ↓",
    },
    {
      slug: "dalawithswag",
      numeral: "[ 02 ]",
      title: ["DALA.", "STUDY"],
      body: "for the lock in sessions. hip hop, indie, lofi, 3 step, house, afrotech.",
      jump: "JUMP TO DALA. ↓",
    },
    {
      slug: "freefallwithswag",
      numeral: "[ 03 ]",
      title: ["FREEFALL.", "CHILL"],
      body: "the drop. no plan, just the fall. neo-soul, r&b, soft amapiano, downtempo.",
      jump: "JUMP TO FREEFALL. ↓",
    },
  ],
  rows: {
    stepwithswag: {
      label: "[ 01 — GOING OUT ]",
      display: "STEP.",
      cover: ["step.", "with.", "swag."],
      body: "confident, pregame vibes, hip hop, hot club energy. amapiano, afrobeats, gqom. sounds of south ah.",
      tags: ["AMAPIANO", "AFROBEATS", "HIP HOP", "GQOM"],
      open: "OPEN STEPWITHSWAG. IN SPOTIFY →",
    },
    dalawithswag: {
      label: "[ 02 — STUDY ]",
      display: "DALA.",
      cover: ["dala.", "with.", "swag."],
      body: "for the lock in sessions. hip hop, indie, lofi, 3 step, house, edm, afrotech.",
      tags: ["HIP HOP", "INDIE", "LOFI", "3 STEP", "HOUSE", "AFROTECH"],
      open: "OPEN DALAWITHSWAG. IN SPOTIFY →",
    },
    freefallwithswag: {
      label: "[ 03 — CHILL ]",
      display: "FREEFALL.",
      cover: ["freefall.", "with.", "swag."],
      body: "the drop. no plan, just the fall. chill. decompression, warmth. neo-soul, r&b, soft amapiano, downtempo.",
      tags: ["NEO-SOUL", "R&B", "SOFT AMAPIANO", "DOWNTEMPO"],
      open: "OPEN FREEFALLWITHSWAG. IN SPOTIFY →",
    },
  },
  list: {
    label: "[ the list ]",
    title: ["FIRST", "ACCESS."],
    body: "one message when an edition opens. nothing else. no paid advertising, no hype.",
    note: "email + whatsapp waitlist",
  },
};

export const legalEntity = {
  name: "GRISEUS REGIUS (PTY) LTD",
  reg: "2026/655803/07",
  location: "Mowbray, Cape Town, South Africa",
  email: "support@crosswithswag.co.za",
  informationOfficer: "Marcus Sibiya, director",
  policyLastUpdated: "19 november 2026",
  vatNote:
    "not vat registered. list prices are in zar and are not vat-inclusive.",
} as const;

export type PolicyParagraph = string | { label: string; text: string };

export type PolicyRow = {
  numeral: string;
  paragraphs: readonly PolicyParagraph[];
};

export type PolicyPageCopy = {
  id: string;
  headId: string;
  kicker: string;
  meta: string;
  display: string;
  intro: string;
  lastUpdated: string;
  rows: readonly PolicyRow[];
};

function policyContactRow(numeral: string): PolicyRow {
  return {
    numeral,
    paragraphs: [
      `${legalEntity.name} · ${legalEntity.reg} · ${legalEntity.location}`,
      `${legalEntity.email} →`,
    ],
  };
}

export const termsPolicy: PolicyPageCopy = {
  id: "terms",
  headId: "terms-head",
  kicker: "[ terms ]",
  meta: "BEFORE YOU BUY",
  display: "TERMS.",
  intro:
    "these terms apply when you buy from crosswithswag.co.za. we sell made-to-order wearable editions through guest checkout. read them with shipping and refunds.",
  lastUpdated: legalEntity.policyLastUpdated,
  rows: [
    {
      numeral: "[ 01 — who we are ]",
      paragraphs: [
        `${legalEntity.name} (registration ${legalEntity.reg}) trades as swag. and cross with swag. we are not vat registered. list prices are in south african rand and are not vat-inclusive.`,
        `our public address is ${legalEntity.location}.`,
        `questions: ${legalEntity.email}.`,
      ],
    },
    {
      numeral: "[ 02 — who may buy ]",
      paragraphs: [
        "you must be at least 16. if you are under 18 you need a parent or guardian's consent to buy and to pay.",
      ],
    },
    {
      numeral: "[ 03 — what you are buying ]",
      paragraphs: [
        "standard edition shirts are printed to order after you pay. each garment is made for you — not pulled from a warehouse shelf.",
        "colours and placement can vary slightly within screen-print tolerances. that is part of a small run, not a fault.",
      ],
    },
    {
      numeral: "[ 04 — price and payment ]",
      paragraphs: [
        "prices on the site are in zar. delivery is extra and chosen at checkout.",
        "payment is through payfast (card and instant eft). you leave this site to pay. we treat an order as paid when payfast notifies us, not when you return to the confirmation page.",
        "we do not store card numbers.",
      ],
    },
    {
      numeral: "[ 05 — delivery ]",
      paragraphs: [
        "you choose at checkout: paxi economy, paxi speed, door-to-door, or private ship in cape town. fees are on the shipping page and match checkout.",
      ],
    },
    {
      numeral: "[ 06 — cancellations ]",
      paragraphs: [
        "you may cancel for a full refund until the order moves to printing (in production). after that the garment is being made for you.",
      ],
    },
    {
      numeral: "[ 07 — returns and faults ]",
      paragraphs: [
        "change-of-mind returns, faults, and uncollected parcels are set out in the refunds policy. they form part of these terms.",
      ],
    },
    {
      numeral: "[ 08 — law ]",
      paragraphs: [
        "these terms are governed by the laws of the republic of south africa. consumer protection act rights that cannot be excluded still apply.",
      ],
    },
    policyContactRow("[ 09 — contact ]"),
  ],
};

export const shippingPolicy: PolicyPageCopy = {
  id: "shipping",
  headId: "shipping-head",
  kicker: "[ shipping ]",
  meta: "HOW IT LEAVES US",
  display: "DELIVERY.",
  intro:
    "delivery is not included in the shirt price. you choose how we send it at checkout. the fees below are what checkout charges.",
  lastUpdated: legalEntity.policyLastUpdated,
  rows: [
    {
      numeral: "[ 01 — paxi economy ]",
      paragraphs: [
        "R60 · 7–9 business days. pep paxi collect. choose a pep point on the map and enter the store code at checkout. we pack the bag and drop it at pep.",
        "pep holds the parcel for 14 calendar days after it arrives; after that paxi returns it to the sending store.",
      ],
    },
    {
      numeral: "[ 02 — paxi speed ]",
      paragraphs: [
        "R110 · 3–5 business days. faster paxi service to the same pep collect point. store code still required.",
        "pep holds the parcel for 14 calendar days after it arrives; after that paxi returns it to the sending store.",
      ],
    },
    {
      numeral: "[ 03 — door-to-door ]",
      paragraphs: [
        "R120 · to your address. courier delivery to the address you enter at checkout. use a complete address where someone can receive the parcel.",
      ],
    },
    {
      numeral: "[ 04 — private ship ]",
      paragraphs: [
        "R0 at checkout — cape town only. hand-over in cape town, or uber connect. the uber connect courier fare is not charged on this website.",
        "we email to confirm delivery before we dispatch.",
        "tell us in the address field how you want to receive it.",
      ],
    },
    {
      numeral: "[ 05 — dispatch ]",
      paragraphs: [
        "we print after payfast confirms payment, then pack and hand off to paxi, courier, or private delivery. timing depends on the method you chose.",
      ],
    },
    {
      numeral: "[ 06 — uncollected pep ]",
      paragraphs: [
        "if a paxi parcel is not collected, you can pay a re-ship fee to send it again, or cancel and receive a refund minus delivery costs already paid.",
        "follow the notice pep sends you.",
      ],
    },
    {
      numeral: "[ 07 — risk ]",
      paragraphs: [
        "risk passes when the parcel is handed to the carrier or when you collect from pep, depending on the method.",
      ],
    },
    policyContactRow("[ 08 — contact ]"),
  ],
};

export const refundsPolicy: PolicyPageCopy = {
  id: "refunds",
  headId: "refunds-head",
  kicker: "[ refunds ]",
  meta: "WHEN WE UNDO A SALE",
  display: "REFUNDS.",
  intro:
    "made-to-order still governs cancellations and faults. change of mind is limited and at your cost to return.",
  lastUpdated: legalEntity.policyLastUpdated,
  rows: [
    {
      numeral: "[ 01 — cancel before print ]",
      paragraphs: [
        "email us before the order moves to printing (in production) and we refund the full amount you paid, including delivery if it was charged.",
      ],
    },
    {
      numeral: "[ 02 — change of mind ]",
      paragraphs: [
        "within 7 days of receiving the item you may return it unworn, with the tags still on. you pay the return shipping.",
      ],
    },
    {
      numeral: "[ 03 — faults ]",
      paragraphs: [
        "if something is wrong with print, size, or material, tell us within 7 days of collection with photos. you choose a reprint or a refund.",
        "when the fault is our error we refund any delivery fee you paid on that order.",
      ],
    },
    {
      numeral: "[ 04 — uncollected paxi ]",
      paragraphs: [
        "if you do not collect from pep, you may pay a re-ship fee or cancel for a refund minus delivery costs.",
        "pep holds the parcel for 14 calendar days after it arrives; after that paxi returns it to the sending store.",
      ],
    },
    {
      numeral: "[ 05 — how we pay you back ]",
      paragraphs: [
        "refunds go back through payfast to the method you paid with, subject to payfast's timing.",
      ],
    },
    {
      numeral: "[ 06 — start a return ]",
      paragraphs: [
        `write ${legalEntity.email} with your order number before you send anything back.`,
      ],
    },
    policyContactRow("[ 07 — contact ]"),
  ],
};

export const privacyPolicy: PolicyPageCopy = {
  id: "privacy",
  headId: "privacy-head",
  kicker: "[ privacy ]",
  meta: "YOUR INFORMATION — KEPT SHORT",
  display: "PRIVACY.",
  intro:
    "GRISEUS REGIUS (PTY) LTD, trading as crosswithswag, is the responsible party for your personal information. we keep it short and we keep it safe.",
  lastUpdated: legalEntity.policyLastUpdated,
  rows: [
    {
      numeral: "[ 01 — what we collect ]",
      paragraphs: [
        "your name, email address, phone number and delivery details (your Paxi point, or your address for door-to-door and private ship). if you join our list, your email. we also keep your order history.",
      ],
    },
    {
      numeral: "[ 02 — why ]",
      paragraphs: [
        "to take and print your order, deliver it, send your receipt and updates, handle returns, and keep the records the law requires. if you joined our list, to tell you when something drops. you can leave the list any time.",
      ],
    },
    {
      numeral: "[ 03 — who sees it ]",
      paragraphs: [
        "only the people who need it to fulfil your order.",
        {
          label: "payfast",
          text: "processes your payment. we never see or store your card or bank details.",
        },
        { label: "paxi and pep", text: "deliver your order." },
        {
          label: "uber",
          text: "only if you choose private ship with Uber Connect.",
        },
        {
          label: "our shop tools",
          text: "hosting, our order database and our email provider, to run the shop and the sign-up list.",
        },
        "we don\u2019t sell your information.",
      ],
    },
    {
      numeral: "[ 04 — how long we keep it ]",
      paragraphs: [
        "as long as we need it to deal with your order and to meet legal and tax record-keeping rules, and for your list subscription until you leave it.",
      ],
    },
    {
      numeral: "[ 05 — your rights ]",
      paragraphs: [
        "you can ask to see what we hold on you, correct it, or ask us to delete it where the law allows. email support@crosswithswag.co.za. our information officer is Marcus Sibiya, director.",
        "if you\u2019re unhappy, you can complain to the Information Regulator: inforegulator.org.za.",
      ],
    },
    {
      numeral: "[ 06 — cookies ]",
      paragraphs: [
        "we use only what the site needs to work, like remembering your cart.",
      ],
    },
    {
      numeral: "[ 07 — changes ]",
      paragraphs: [
        "we may update this page. the date at the top tells you when.",
      ],
    },
    policyContactRow("[ 08 — contact ]"),
  ],
};

/** Figma 451:452 Footer — glyph mark only; legal detail on policy pages and contact. */
export const footer = {
  editions: [
    { label: "shop — standard edition", href: "/#shop" },
    { label: "archive", href: "/archive" },
  ],
  info: [
    { label: "manifesto", href: "/manifesto" },
    { label: "contact", href: "/contact" },
  ],
  support: [
    { label: "terms", href: "/terms" },
    { label: "shipping", href: "/shipping" },
    { label: "refunds", href: "/refunds" },
    { label: "privacy", href: "/privacy" },
  ],
  metaLeftLead: "WEARABLE EDITIONS + A SPACE —",
  metaLeftPlace: " CAPE TOWN, WESTERN CAPE, SOUTH AFRICA",
  metaRight: `GRISEUS REGIUS (PTY) LTD ${site.year}`,
};

// Coming-soon poster (Figma file lCZqp5HNaFCPBcWgPzAwUU, node 202:253).
// Strings marked VERIFY were not machine-readable from Figma; confirm against the Copy deck.
export const comingSoon = {
  label: "COMING SOON",
  identifier: "WEARABLE EDITIONS",
  statement: ["the next edition", "is being made."],
  emailLabel: "EMAIL ADDRESS",
  emailPlaceholder: "name@email.com",
  emailError: "enter a valid email, including @.", // VERIFY
  consentLabel: "yes, tell me when the next edition opens.", // VERIFY
  consentDetail:
    "one message when an edition opens. nothing else. you can unsubscribe at any time.", // VERIFY
  consentError: "tick the box to continue.", // VERIFY
  submit: "TELL ME WHEN IT OPENS →",
  submitting: "SENDING…",
  retry: "TRY AGAIN →",
  note: "no paid advertising. no hype.", // VERIFY
  successLabel: "SIGNED UP", // VERIFY
  successHeadline: "received.",
  successBody: "we will write once, when the next edition opens.", // VERIFY
  successNote: "nothing to buy. nothing to confirm.", // VERIFY
  failureHeadline: "that did not go through.", // VERIFY
  failureFallback: "nothing was saved. try again in a moment.", // VERIFY
  footerLeft: "CAPE TOWN — 2026", // VERIFY
  footerRight: "CROSSWITHSWAG.CO.ZA", // VERIFY
};

// NEW: 404 copy from Figma 21:618 (verbatim, curly apostrophe kept). The optional 21:9 photograph slot is a
// designer note in Figma and the Drive 404 folder is empty, so the page is type-only; `gap` is shown as a label.
export const notFoundPage = {
  label: "[ 404 ]",
  labelRight: "NOTHING LIVES AT THIS ADDRESS",
  display: ["NOT", "HERE."],
  lines: ["some things close. some were never here.", "we don\u2019t explain the gap. we point you home."],
  links: [
    { label: "SHOP THE STANDARD EDITION →", href: "/#shop" },
    { label: "THE ARCHIVE →", href: "/archive" },
    { label: "THE MANIFESTO →", href: "/manifesto" },
  ],
  gap: "[ 404 photograph — not yet supplied ]",
};
