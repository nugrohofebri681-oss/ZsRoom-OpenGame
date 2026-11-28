// ZsRoom art-bible palette. Every material colour in the game comes from here
// so the world reads as one cohesive, warm, restrained diorama.
// See docs/ART_BIBLE.md for roles and usage ratios.
export const P = {
  // Architecture base (muted, low saturation)
  cream: 0xf3e6cf,
  creamWarm: 0xeedbb9,
  plaster: 0xe9dcc6,
  plasterShade: 0xd8c6a8,
  sand: 0xd9c19b,
  sage: 0xa9b793,
  sageDeep: 0x7d8f6a,
  mint: 0xbfd4c2,
  dustyBlue: 0x8fa9b8,
  skyBlue: 0xa8c8d8,
  // Wood family
  teak: 0xa86f43,
  teakDark: 0x7a4b2c,
  oak: 0xc99a6b,
  oakLight: 0xdcb98e,
  walnut: 0x5e3a24,
  rattan: 0xc8a06a,
  // Accent family (the "Zila" colours)
  maroon: 0x7e2e36,
  rose: 0xd99a9a,
  dustyRose: 0xc98b88,
  blush: 0xf0c7bf,
  terracotta: 0xbd6a47,
  roofClay: 0xa65a3d,
  roofDark: 0x7f4434,
  mustard: 0xd9a845,
  teal: 0x2f7d7a,
  tealLight: 0x5fa8a0,
  orange: 0xe58a3a,
  // Neutrals
  white: 0xf7f3ec,
  offWhite: 0xece6dc,
  linen: 0xe8dccb,
  greyWarm: 0x9b958c,
  charcoal: 0x3a3532,
  ink: 0x26211f,
  black: 0x1d1a19,
  metal: 0xb9b6b0,
  metalDark: 0x5b5955,
  glass: 0xcfe3e8,
  // Ground
  asphalt: 0x5f5c5a,
  asphaltLight: 0x77736e,
  concrete: 0xbab3a6,
  paving: 0xc9bca5,
  grass: 0x8fa665,
  grassDeep: 0x6d8a4c,
  soil: 0x8a6a4c,
  // Foliage
  leaf: 0x6f9a52,
  leafDeep: 0x4f7a40,
  leafLight: 0x9cbf6a,
  palmLeaf: 0x5f8f48,
  flowerPink: 0xe58fa0,
  flowerWhite: 0xfaf3ea,
  flowerYellow: 0xf2c94c,
  flowerRed: 0xd2504a,
  // Skin tones
  skinA: 0xe7b896,
  skinB: 0xd29c76,
  skinC: 0xb57e5a,
  skinD: 0x8d5a3d,
  hairBlack: 0x231b18,
  hairBrown: 0x4a3226,
} as const;

export type PaletteKey = keyof typeof P;
