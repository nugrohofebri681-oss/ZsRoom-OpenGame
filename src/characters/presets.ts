import { P } from '../rendering/palette';
import type { Appearance } from './character';

// Protagonists and wardrobe. Male protagonist is 5 cm taller than the female
// protagonist (1.65 m vs 1.60 m), within the 3–6 cm brief.

export interface Outfit {
  id: string;
  nameKey: string;
  category: 'indoor' | 'outdoor' | 'campus' | 'cafe' | 'travel' | 'beach' | 'special';
  apply: (base: Appearance) => Appearance;
}

export const ZILA_BASE: Appearance = {
  gender: 'f', height: 1.6, skin: P.skinA, hair: 'long', hairColor: P.hairBlack,
  top: { color: P.cream, accent: P.maroon, sleeve: 'short', length: 0 },
  bottom: { color: P.dustyRose, style: 'pants' }, shoes: P.offWhite,
};

export const RAFI_BASE: Appearance = {
  gender: 'm', height: 1.65, skin: P.skinB, hair: 'short', hairColor: P.hairBlack,
  top: { color: P.maroon, accent: P.cream, sleeve: 'short', length: 0 },
  bottom: { color: P.charcoal, style: 'pants' }, shoes: P.white,
};

export const OUTFITS: Record<'f' | 'm', Outfit[]> = {
  f: [
    { id: 'f_home', nameKey: 'outfit.f_home', category: 'indoor', apply: (b) => ({ ...b, hair: 'bun', top: { color: P.cream, accent: P.dustyRose, sleeve: 'short', length: 0.12, pattern: 'stripe' }, bottom: { color: P.dustyRose, style: 'wide' }, shoes: P.blush }) },
    { id: 'f_daily', nameKey: 'outfit.f_daily', category: 'outdoor', apply: (b) => ({ ...b, hair: 'hijab', hijabColor: P.dustyRose, top: { color: P.cream, accent: P.maroon, sleeve: 'long', length: 0.34 }, bottom: { color: P.maroon, style: 'wide' }, shoes: P.offWhite, bag: P.oakLight }) },
    { id: 'f_campus', nameKey: 'outfit.f_campus', category: 'campus', apply: (b) => ({ ...b, hair: 'hijab', hijabColor: P.black, top: { color: P.white, accent: P.dustyBlue, sleeve: 'long', length: 0.3 }, bottom: { color: P.dustyBlue, style: 'wide' }, shoes: P.charcoal, bag: P.teakDark }) },
    { id: 'f_cafe', nameKey: 'outfit.f_cafe', category: 'cafe', apply: (b) => ({ ...b, hair: 'hijab', hijabColor: P.cream, top: { color: P.teakDark, accent: P.cream, sleeve: 'long', length: 0.36 }, bottom: { color: P.black, style: 'wide' }, shoes: P.cream }) },
  ],
  m: [
    { id: 'm_home', nameKey: 'outfit.m_home', category: 'indoor', apply: (b) => ({ ...b, top: { color: P.offWhite, accent: P.dustyBlue, sleeve: 'short', length: 0 }, bottom: { color: P.dustyBlue, style: 'shorts' }, shoes: P.charcoal }) },
    { id: 'm_daily', nameKey: 'outfit.m_daily', category: 'outdoor', apply: (b) => ({ ...b, top: { color: P.maroon, accent: P.cream, sleeve: 'short', length: 0.08 }, bottom: { color: P.charcoal, style: 'pants' }, shoes: P.white }) },
    { id: 'm_campus', nameKey: 'outfit.m_campus', category: 'campus', apply: (b) => ({ ...b, top: { color: P.dustyBlue, accent: P.white, sleeve: 'long', length: 0.08, pattern: 'stripe' }, bottom: { color: P.teakDark, style: 'pants' }, shoes: P.black, bag: P.charcoal }) },
    { id: 'm_cafe', nameKey: 'outfit.m_cafe', category: 'cafe', apply: (b) => ({ ...b, top: { color: P.black, accent: P.oakLight, sleeve: 'short', length: 0.06 }, bottom: { color: P.cream, style: 'pants' }, shoes: P.teakDark }) },
  ],
};

export function outfitById(gender: 'f' | 'm', id: string) {
  return OUTFITS[gender].find((o) => o.id === id) ?? OUTFITS[gender][1];
}

export function protagonistAppearance(gender: 'f' | 'm', outfitId: string): Appearance {
  const base = gender === 'f' ? ZILA_BASE : RAFI_BASE;
  return outfitById(gender, outfitId).apply(base);
}

// ---- NPC appearances (original characters) ----
export const NPC_LOOKS: Record<string, Appearance> = {
  mak: { gender: 'f', height: 1.55, build: 1.06, skin: P.skinB, hair: 'hijab', hijabColor: P.sageDeep, hairColor: P.hairBlack, top: { color: P.sage, accent: P.cream, sleeve: 'long', length: 0.5 }, bottom: { color: P.teakDark, style: 'wide' }, shoes: P.teakDark },
  kakNisa: { gender: 'f', height: 1.58, skin: P.skinA, hair: 'hijab', hijabColor: P.teal, hairColor: P.hairBlack, top: { color: P.white, accent: P.teal, sleeve: 'long', length: 0.3, pattern: 'apron' }, bottom: { color: P.charcoal, style: 'wide' }, shoes: P.charcoal },
  bangJi: { gender: 'm', height: 1.68, build: 1.12, skin: P.skinC, hair: 'buzz', hairColor: P.hairBlack, top: { color: P.offWhite, accent: P.teakDark, sleeve: 'short', length: 0.06, pattern: 'apron' }, bottom: { color: P.charcoal, style: 'pants' }, shoes: P.black },
  dimas: { gender: 'm', height: 1.7, skin: P.skinB, hair: 'short', hairColor: P.hairBrown, glasses: true, top: { color: P.sageDeep, accent: P.cream, sleeve: 'short', length: 0.06 }, bottom: { color: P.dustyBlue, style: 'pants' }, shoes: P.white, bag: P.charcoal },
  pakRT: { gender: 'm', height: 1.64, build: 1.1, skin: P.skinC, hair: 'buzz', hairColor: 0x6f6a66, top: { color: P.dustyBlue, accent: P.white, sleeve: 'long', length: 0.1 }, bottom: { color: P.charcoal, style: 'pants' }, shoes: P.teakDark },
  bukRos: { gender: 'f', height: 1.52, build: 1.1, skin: P.skinC, hair: 'hijab', hijabColor: P.mustard, hairColor: P.hairBlack, top: { color: P.terracotta, accent: P.cream, sleeve: 'long', length: 0.5 }, bottom: { color: P.walnut, style: 'wide' }, shoes: P.walnut },
  student1: { gender: 'f', height: 1.57, skin: P.skinA, hair: 'hijab', hijabColor: P.dustyBlue, hairColor: P.hairBlack, top: { color: P.offWhite, accent: P.dustyBlue, sleeve: 'long', length: 0.3 }, bottom: { color: P.charcoal, style: 'wide' }, shoes: P.white, bag: P.mustard },
  student2: { gender: 'm', height: 1.69, skin: P.skinB, hair: 'short', hairColor: P.hairBlack, top: { color: P.mustard, accent: P.charcoal, sleeve: 'short', length: 0.05 }, bottom: { color: P.charcoal, style: 'pants' }, shoes: P.charcoal },
  customer1: { gender: 'm', height: 1.66, skin: P.skinD, hair: 'short', hairColor: P.hairBlack, top: { color: P.tealLight, accent: P.white, sleeve: 'short', length: 0.05 }, bottom: { color: P.sand, style: 'pants' }, shoes: P.teakDark },
  customer2: { gender: 'f', height: 1.55, skin: P.skinB, hair: 'hijab', hijabColor: P.maroon, hairColor: P.hairBlack, top: { color: P.cream, accent: P.maroon, sleeve: 'long', length: 0.4 }, bottom: { color: P.greyWarm, style: 'wide' }, shoes: P.cream },
  elder: { gender: 'm', height: 1.6, build: 1.0, skin: P.skinC, hair: 'buzz', hairColor: 0xd9d4cc, top: { color: P.white, accent: P.sageDeep, sleeve: 'long', length: 0.2 }, bottom: { color: P.sageDeep, style: 'pants' }, shoes: P.black },
};
