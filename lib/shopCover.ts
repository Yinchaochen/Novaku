import { COVER_FACES, pickFace, type CoverFace } from './coverFonts';
import { mix, textEm, wrappedLines } from './postCover';

/**
 * The cover of a Postervia Shops announcement (D-202): the magazine cover or
 * the arch, the backend's choice, set from the shop's own facts in the reader's
 * language. Ported from the prototype lisum approved on 2026-12-13
 * (outputs/shop-cover-templates-2026-12/src.html); every size here is in
 * hundredths of the card's width, as the prototype's cqw were, and widths are
 * estimated from the fonts' own advances rather than measured (D-166).
 * components/community/ShopCover.tsx draws the plan.
 */

/** `community_posts.cover_spec.shop` as the API sends it (merchants/announce.py). */
export interface ShopSpec {
  merchant_user_id: string;
  template?: string | null;
  /** May hold soft hyphens where a long compound may break: Änderungs­schneiderei. */
  name: string;
  kind: string;
  category: string;
  category_other: string | null;
  /** The English name of a shop whose category is its own word; translated as the cover word. */
  category_label?: string | null;
  street: string | null;
  city: string | null;
  website_host: string | null;
  opened_year: number | null;
  opened_month: number | null;
}

export type ShopTemplate = 'magazine' | 'arch';

export const SHOP_ASPECT = 3 / 4;
/** The card's height, in hundredths of its width. */
const H = 400 / 3;

export const SOFT_HYPHEN = '­';
const CJK = /[　-〿㐀-鿿豈-﫿＀-￯]/;
/** Kerning and Android's line breaker leave a line a little less room than the advances add up to. */
const LINE_SLACK = 0.97;

export const CREAM = '#FFF6EA';
export const HAND = '#F3D58C';
export const MAGAZINE_PANELS = ['#7A4E43', '#4F5D49', '#46536A', '#7A5A2E'] as const;
/** Paper and ink of the arch; the backend's palette number picks one. */
export const ARCH_PALETTES = [
  ['#F3E6D6', '#3B2A22'],
  ['#E9D5CB', '#4A2C25'],
  ['#DCE1D0', '#2F3A2A'],
  ['#D9E0E4', '#25303A'],
] as const;

export function shopOf(post: { cover_spec?: { v?: number; shop?: ShopSpec | null } | null }): {
  shop: ShopSpec;
  template: ShopTemplate;
} | null {
  const shop = post.cover_spec?.shop;
  if (post.cover_spec?.v !== 1 || !shop || typeof shop.name !== 'string' || !shop.name.trim()) return null;
  return { shop, template: shop.template === 'arch' ? 'arch' : 'magazine' };
}

export function plainName(name: string): string {
  return name.split(SOFT_HYPHEN).join('');
}

function lower(text: string, locale: string): string {
  try {
    return text.toLocaleLowerCase(locale);
  } catch {
    return text.toLowerCase();
  }
}

export function upper(text: string, locale: string): string {
  try {
    return text.toLocaleUpperCase(locale);
  } catch {
    return text.toUpperCase();
  }
}

/** The category, unless the shop's name already says it: Bäckerei Morgenrot, 广州玫瑰茶餐厅. */
export function categoryLine(name: string, category: string, locale: string): string {
  const word = category.trim();
  if (!word) return '';
  return lower(plainName(name), locale).includes(lower(word, locale)) ? '' : word;
}

/** A shop that typed its own category: the reader's translation of its English kind, or its own word. */
export function ownCategory(shop: ShopSpec, translatedWord: string | null | undefined): string {
  return (translatedWord || shop.category_label || shop.category_other || '').trim();
}

export function shopAddress(shop: ShopSpec): string {
  if (shop.kind === 'online') return shop.website_host ?? '';
  return [shop.street, shop.city].filter(Boolean).join(', ');
}

/** D-148: a face only for a string it can draw whole; Chinese strings get the Chinese face. */
function faceFor(text: string, latin: CoverFace, cjk: CoverFace): CoverFace | null {
  return pickFace([CJK.test(text) ? cjk : latin], 0, text);
}

export type FaceReady = (face: CoverFace) => boolean;

function familyOf(face: CoverFace | null, ready: FaceReady): string | null {
  return face && ready(face) ? COVER_FACES[face].family : null;
}

interface Token {
  text: string;
  /** What joins it to the token before: a space, nothing (between Han glyphs) or a soft hyphen. */
  glue: '' | ' ' | typeof SOFT_HYPHEN;
}

function tokensOf(text: string): Token[] {
  if (CJK.test(text)) return Array.from(text.replace(/\s+/g, '')).map((ch) => ({ text: ch, glue: '' }));
  const tokens: Token[] = [];
  text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .forEach((word, w) =>
      word.split(SOFT_HYPHEN).forEach((part, p) => tokens.push({ text: part, glue: p ? SOFT_HYPHEN : w ? ' ' : '' })),
    );
  return tokens.filter((token) => token.text.length > 0);
}

function* cutsOf(n: number, k: number, from = 0): Generator<number[]> {
  if (k === 0) {
    yield [];
    return;
  }
  for (let i = from; i <= n - k; i += 1) for (const rest of cutsOf(n, k - 1, i + 1)) yield [i, ...rest];
}

export interface TextFit {
  size: number;
  lines: string[];
}

/**
 * The largest size at which the text fits `w` (and `h`) on up to `lines`
 * lines. A line may end at a space, between two Han glyphs, or at a soft
 * hyphen, where it gets a hyphen; more lines and a broken word must each buy a
 * clearly larger size. At the same size, the more even split wins.
 */
export function fitText(
  text: string,
  family: string | null,
  o: { w: number; max: number; lines: number; lh: number; h?: number; pen?: number },
): TextFit | null {
  const tokens = tokensOf(text);
  if (tokens.length === 0) return null;
  let best: { size: number; lines: string[]; score: number; spread: number } | null = null;
  for (let count = 1; count <= Math.min(o.lines, tokens.length); count += 1) {
    for (const cuts of cutsOf(tokens.length - 1, count - 1)) {
      const lines: string[] = [];
      let start = 0;
      let hyphens = 0;
      for (const end of [...cuts, tokens.length - 1]) {
        let line = tokens
          .slice(start, end + 1)
          .map((token, i) => (i > 0 && token.glue === ' ' ? ' ' : '') + token.text)
          .join('');
        if (tokens[end + 1]?.glue === SOFT_HYPHEN) {
          line += '-';
          hyphens += 1;
        }
        lines.push(line);
        start = end + 1;
      }
      const widest = Math.max(...lines.map((line) => textEm(line, family)));
      let size = Math.min(o.max, (o.w * LINE_SLACK) / widest);
      if (o.h) size = Math.min(size, o.h / (count * o.lh));
      const score = size * (1 - (o.pen ?? 0.12) * (count - 1)) * (1 - 0.2 * hyphens);
      const lengths = lines.map((line) => Array.from(line).length);
      const spread = Math.max(...lengths) - Math.min(...lengths);
      const tie = best !== null && Math.abs(score - best.score) <= 1e-6;
      if (
        best === null ||
        score > best.score + 1e-6 ||
        (tie && (spread < best.spread || (spread === best.spread && lines[0].length > best.lines[0].length)))
      ) {
        best = { size, lines, score, spread };
      }
    }
  }
  return best ? { size: best.size, lines: best.lines } : null;
}

export interface ShopItem {
  name: string;
  /** Already formatted for the reader, or the shop's "ask in the shop" line. */
  price: string;
  ask: boolean;
}

export interface PriceRow {
  name: string;
  price: string;
  priceFace: CoverFace | null;
  nameSize: number;
  priceSize: number;
}

export interface PriceList {
  rows: PriceRow[];
  height: number;
  wraps: boolean;
}

export const ROW_PADDING = 1.3;
export const PRICE_GAP = 3;

/**
 * One product a line, its price in a yellow hand at the right, or under the
 * name when the two do not fit together. A price the shop did not give is
 * its "ask in the shop" line, a size smaller so it usually stays beside the name.
 */
export function priceList(items: ShopItem[], count: number, size: number, width: number, ready: FaceReady): PriceList {
  let height = 0;
  let wraps = false;
  const rows = items.slice(0, count).map((item) => {
    const priceFace = faceFor(item.price, 'kalam', 'mashan');
    const priceSize = item.ask ? size * 0.9 : size * 1.15;
    const nameWidth = textEm(item.name, null) * size;
    const priceWidth = textEm(item.price, familyOf(priceFace, ready)) * priceSize;
    const lines =
      nameWidth + PRICE_GAP + priceWidth <= width ? 1 : nameWidth <= width ? 2 : Math.ceil(nameWidth / width) + 1;
    wraps ||= lines > 1;
    height += (lines === 1 ? Math.max(size, priceSize) : (lines - 1) * size + priceSize) * 1.25 + ROW_PADDING * 2;
    return { name: item.name, price: item.price, priceFace, nameSize: size, priceSize };
  });
  return { rows, height, wraps };
}

export interface ShopWords {
  /** As stored: soft hyphens mark where a long word may break. */
  name: string;
  /** In the reader's language, '' when the name already says it. */
  category: string;
  since: string | null;
  address: string;
  items: ShopItem[];
}

export interface MagazinePlan {
  panel: string;
  /** Height of the photo, or null for the cover with no photo. */
  photoHeight: number | null;
  nameFace: CoverFace | null;
  name: TextFit | null;
  nameLead: number;
  /** Letter-spacing of the name, in ems: Playfair set a touch tight, Han glyphs left alone. */
  nameTrack: number;
  kicker: string;
  list: PriceList;
  address: string;
  /** Space above the name, below the kicker, for the cover with no photo. */
  nameZone: { top: number; bottom: number } | null;
}

export const MAGAZINE = { x: 6, width: 88, kicker: 4.4, address: 4.2 } as const;

/**
 * A photo on top with nothing over it and a block of colour under it: the
 * name in cream, a line of category and year, two products and the address.
 * Without a photo the colour takes the card: category and year at the top,
 * the name in the middle, three products and the address at the foot. The
 * name is always the largest text on the card.
 */
export function magazinePlan(words: ShopWords, hasPhoto: boolean, palette: number, ready: FaceReady): MagazinePlan {
  const { width: W, kicker: kickerSize, address: addressSize } = MAGAZINE;
  const cjk = CJK.test(words.name);
  const nameFace = faceFor(plainName(words.name), 'playfair', 'serifsc');
  const family = familyOf(nameFace, ready);
  const lead = cjk ? 1.12 : 0.98;
  const kicker = [words.category, words.since].filter(Boolean).join(' · ');
  const kickerHeight = wrappedLines(kicker, null, kickerSize, W) * kickerSize * 1.3;
  const addressHeight = wrappedLines(words.address, null, addressSize, W) * addressSize * 1.3;
  const count = hasPhoto ? 2 : 3;
  // Products are the same size with a photo or without; a price that would drop under its name shrinks the list a little first.
  let size = 5;
  let list = priceList(words.items, count, size, W, ready);
  while (list.wraps && size > 4.45) {
    size -= 0.1;
    list = priceList(words.items, count, size, W, ready);
  }
  const panel = MAGAZINE_PANELS[((palette % 4) + 4) % 4];
  const base = { panel, nameFace, nameLead: lead, nameTrack: cjk ? 0 : -0.01, kicker, list, address: words.address };

  if (hasPhoto) {
    const rest =
      5 +
      (kicker ? 1.4 + kickerHeight : 0) +
      (list.rows.length ? 2.4 + list.height : 0) +
      (words.address ? 1.8 + addressHeight : 0) +
      4.8;
    const name = fitText(words.name, family, { w: W, max: cj(cjk, 11.5, 13), lines: 2, lh: lead, h: Math.max(8, H - 62 - rest) });
    const nameHeight = name ? name.lines.length * name.size * lead : 0;
    return { ...base, photoHeight: H - rest - nameHeight, name, nameZone: null };
  }

  const addressTop = H - 5.5 - addressHeight;
  const listTop = (words.address ? addressTop - 2.2 : H - 5.5) - list.height;
  const top = 7 + (kicker ? kickerHeight + 2 : 0);
  const bottom = listTop - 3;
  const name = fitText(words.name, family, { w: W, max: cj(cjk, 17, 19), lines: 3, lh: lead, h: Math.max(8, bottom - top) });
  return { ...base, photoHeight: null, name, nameZone: { top, bottom } };
}

function cj(cjk: boolean, han: number, latin: number): number {
  return cjk ? han : latin;
}

export interface ArchPlan {
  paper: string;
  ink: string;
  /** The tint inside an arch with no photo. */
  wash: string;
  /** Upper case, spaced out; '' when the name already says it. */
  category: string;
  /** Where the arch starts, below the category line or in its place. */
  archTop: number;
  nameFace: CoverFace | null;
  name: TextFit | null;
  nameLead: number;
  meta: string[];
  /** The products handwritten inside an arch with no photo. */
  items: { name: string; nameFace: CoverFace | null; price: string; priceFace: CoverFace | null }[];
}

export const ARCH = {
  width: 62,
  ring: 2.2,
  kicker: 4.6,
  meta: 4.6,
  metaLead: 1.35,
  item: 7.6,
  itemLead: 1.05,
  itemPrice: 6.2,
  itemPriceLead: 1.1,
  itemGap: 3,
  /** The products start this far below the top of the arch, clear of its curve, and stop this far above its foot. */
  itemsTop: 12,
  itemsBottom: 4,
  /** Inside the arch, less 5 on each side. */
  itemsWidth: 52,
} as const;

/**
 * Light paper, a spaced-out category on top, the first photo in an arch and the
 * name handwritten under it with the address and the year. With no photo the
 * products are handwritten inside the arch instead, as many of the first three
 * as the arch has room for.
 */
export function archPlan(words: ShopWords, palette: number, locale: string, ready: FaceReady): ArchPlan {
  const [paper, ink] = ARCH_PALETTES[((palette % 4) + 4) % 4];
  const name = plainName(words.name);
  const nameFace = faceFor(name, 'caveat', 'longcang');
  const lead = CJK.test(name) ? 1.12 : 1;
  const category = words.category ? upper(words.category, locale) : '';
  const fit = fitText(name, familyOf(nameFace, ready), { w: 85, max: 15, lines: 2, lh: lead });
  const meta = [words.address, words.since].filter((line): line is string => Boolean(line));
  const metaHeight = meta.reduce((sum, line) => sum + wrappedLines(line, null, ARCH.meta, 88) * ARCH.meta * ARCH.metaLead, 0);
  const archTop = category ? 17 : 9.5;
  const archBottom =
    H - 5.5 - (meta.length ? 1.4 + metaHeight : 0) - (fit ? fit.lines.length * fit.size * lead : 0) - 3.6;
  let room = archBottom - archTop - ARCH.itemsTop - ARCH.itemsBottom;
  const items: ArchPlan['items'] = [];
  for (const item of words.items.slice(0, 3)) {
    const itemFace = faceFor(item.name, 'caveat', 'longcang');
    const priceFace = faceFor(item.price, 'caveat', 'longcang');
    const height =
      (items.length ? ARCH.itemGap : 0) +
      wrappedLines(item.name, familyOf(itemFace, ready), ARCH.item, ARCH.itemsWidth) * ARCH.item * ARCH.itemLead +
      wrappedLines(item.price, familyOf(priceFace, ready), ARCH.itemPrice, ARCH.itemsWidth) * ARCH.itemPrice * ARCH.itemPriceLead;
    if (height > room) break;
    room -= height;
    items.push({ name: item.name, nameFace: itemFace, price: item.price, priceFace });
  }
  return {
    paper,
    ink,
    wash: mix(paper, ink, 0.09),
    category,
    archTop,
    nameFace,
    name: fit,
    nameLead: lead,
    meta,
    items,
  };
}

/** Every on-demand face a plan draws with, so the cover can ask for them up front. */
export function facesOf(plan: MagazinePlan | ArchPlan): CoverFace[] {
  const faces = new Set<CoverFace>();
  if (plan.nameFace) faces.add(plan.nameFace);
  if ('list' in plan) plan.list.rows.forEach((row) => row.priceFace && faces.add(row.priceFace));
  else
    plan.items.forEach((item) => {
      if (item.nameFace) faces.add(item.nameFace);
      if (item.priceFace) faces.add(item.priceFace);
    });
  return Array.from(faces);
}
