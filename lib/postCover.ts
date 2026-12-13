/**
 * What a text-only post's cover says, and how it is set.
 *
 * A post with no picture used to be a tinted square with the first three lines
 * of the body poured into it. Xiaohongshu gives every text post a designed
 * cover instead, and lisum asked for the same, pointing at the craft of
 * Western journaling. This is the decision half of that: a pure function that
 * chooses the sentence, the palette, the type size and the ground, before
 * anything is drawn.
 *
 * Three rules carry the whole thing, and each exists because the obvious
 * alternative fails in a specific way:
 *
 * 1. It is an EXTRACT, not a prefix. Pouring the body in from the top is what
 *    ships today and it reads as truncation, because it is. A whole sentence,
 *    chosen, reads as an epigraph.
 * 2. It never restates the title. The card prints the title 10dp below the
 *    cover, and the seeded posts are the worst offenders: "Getting from BER
 *    into the city" opens with "To get from BER into the city smoothly…".
 *    Printing that above itself is the echo the cover exists to abolish.
 * 3. The size comes from the sentence's length, in bands, snapped to a ladder.
 *    Continuous auto-fitting is exactly what makes generated cards look
 *    auto-fitted; a size that is always one of four values does not.
 *
 * Rendering lives in components/community/PostCover.tsx. This file does no
 * measurement and touches no React, for the same reason lib/cardAspect.ts does
 * not: the card's geometry has to be known before layout, not after it.
 */

import { bodyMayBeStale } from './postUpdates';
import { COVER_CUTOUTS, type CoverCutout, type CutoutHue } from './coverCutouts';
import { faceCovers, familyAdvance, pickFace, type CoverFace } from './coverFonts';

export type CoverType = 'guide' | 'question' | 'recommendation' | 'experience' | 'warning';

export interface CoverPalette {
  /** The stock. Deliberately the deepened D-088 tints, not notebook ivory. */
  paper: string;
  /** The ground's dots or rules: 1.2–1.4:1 against the paper, never more. */
  dot: string;
  /** Rubric and metadata. ~5:1. */
  secondary: string;
  /** Body ink. */
  ink: string;
  /** One accent, used once. */
  accent: string;
  /** The highlighter swipe: the accent, already composited over the paper. */
  wash: string;
  /**
   * The ink written ON the wash when it is not the body ink: a tape label or
   * a sticky note carries dark writing whatever the page's ink is (D-164).
   * Absent means the body ink, which is every family before the packs.
   */
  washInk?: string;
}

/**
 * The phrase the rule goes under, and the text either side of it.
 *
 * Three parts rather than an index pair because the renderer sets them as
 * separate blocks: the phrase gets one of its own so a rounded rule can be
 * drawn under it at exactly the width of its text. `coverPlan` is what refuses
 * a phrase that will not fit that line — the picker only reads the sentence.
 */
export interface CoverHighlight {
  before: string;
  span: string;
  /** Whatever trails the phrase — in practice the full stop, left unpainted. */
  after: string;
}

export interface CoverPlan {
  palette: CoverPalette;
  /** The sentence the cover prints. Empty when the post has nothing to lift. */
  keyLine: string;
  /** The phrase to wash, or null when the line is too short to have a shape. */
  highlight: CoverHighlight | null;
  /** One emoji, set as a stamp in the margin. Null when nothing fits the post. */
  sticker: string | null;
  /**
   * The thematic mark set enormous and faint behind the text, bleeding off the
   * top right corner.
   *
   * Half the covers drew `ground: 'plain'` and were exactly that — a flat
   * panel of colour. lisum put a Xiaohongshu card beside one: theirs is never
   * a plain field, it carries a big soft grey mark, and that mark is about
   * what the post says. Slug-derived, so it stays on theme in all 106
   * locales, which a mark chosen from the words could not. See `coverMark`
   * for why it is a glyph and not the sticker enlarged.
   */
  watermark: string | null;
  /** Type size as a fraction of the canvas width. */
  sizeRatio: number;
  /** Multiplier on the size. Tightens as the size grows, as leading does. */
  leading: number;
  maxLines: number;
  /**
   * Which stationery ground to draw. Stable per post.
   *
   * Dots or nothing, for the families. A ruled variant was drawn first and
   * rejected on sight: without measuring the text there is no way to land the
   * rules on the baselines, so they struck through the words instead of
   * sitting under them. A dot field is the ground you can write over precisely
   * because it does not assert a baseline — which is why dotted notebooks
   * exist. The packs (D-164) add the grounds their references actually have —
   * a grid, a crumpled sheet, a toned sketch paper, a patterned field — and the
   * ruled one comes back only on the Chloe page, where the lines sit under a
   * title set at the page's own pitch and never under a measured paragraph.
   */
  ground: CoverGround;
  /** The family the author chose, or null when nobody chose (D-141). */
  template: CoverTemplateId | null;
  /** Where the words sit on the card (D-146). */
  layout: CoverLayout;
  /** A cover with no sentence worth lifting: header and paper, nothing false. */
  isBlank: boolean;
  /** How the marked phrase is drawn (D-164). 'bar' is the rounded rule every family drew. */
  highlightStyle: CoverHighlightStyle;
  /** How stickers are drawn. 'emoji' is the system glyph the families set; the packs draw their own. */
  stickerStyle: CoverStickerStyle;
  /** The drawn stickers a pack places when the author placed none. Empty for the families. */
  stickers: CoverStickerPlacement[];
  /** Small marker doodles scattered in the margins (packs only). */
  doodles: CoverDoodle[];
  /** The bundled face the title is set in, when the pack has one that covers it. */
  face: CoverFace | null;
  /** The face for tape labels and sticky notes, same rule. */
  labelFace: CoverFace | null;
  /** The pack's own data, for the renderer. Null for the families and the default. */
  pack: CoverTemplate | null;
  /** The collage pack's one public-domain plate cut out of its paper; null elsewhere. */
  cutout: CoverCutout | null;
  /** Where the cutout sits: the tutorial's two places for a page's visual centre. */
  cutoutCorner: 'topRight' | 'bottomLeft';
}

export type CoverGround = 'dotted' | 'plain' | 'grid' | 'ruled' | 'crumpled' | 'toned' | 'motif';
export type CoverHighlightStyle = 'bar' | 'block' | 'brush' | 'scribble' | 'tape' | 'sticky';
export type CoverStickerStyle = 'emoji' | 'puffy' | 'diecut' | 'ink' | 'crayon';
/** The decorations a pack's reference page carries, each drawn by the renderer. */
export type CoverDecor = 'grain' | 'spiral' | 'splash' | 'ransom' | 'stamps' | 'scrap' | 'tab' | 'nametag' | 'collage';

export interface CoverStickerPlacement {
  id: string;
  /** Side, in canvas units (u = W/18). */
  sizeU: number;
  /** Degrees. */
  rot: number;
  /** The small second mark, placed on the opposite corner. */
  second: boolean;
}

export interface CoverDoodle {
  id: string;
  /** Centre, as fractions of the card. */
  x: number;
  y: number;
  colour: string;
  sizeU: number;
  rot: number;
}

/**
 * Nine stocks, spread across a post's id, measured off Xiaohongshu's wall.
 *
 * lisum asked twice whether their colours could simply be copied, and the
 * measured answer was no both times: cream #F7F3E6 sits ΔE 3.7 from our page,
 * ivory 3.3, near-white 2.9, and D-088 had already measured that exact failure
 * at "14 units" and called the card invisible. Two rounds were spent building
 * around it — cool stocks, then a solver for the least chroma that clears the
 * page, which collapsed all ten to the same grey and made the thing MORE
 * uniform, not less.
 *
 * Then the premise was rechecked rather than the arithmetic, and the premise
 * had expired. D-088 measured a FLAT panel. This cover is no longer flat: it
 * carries a watermark bleeding off one corner, a dot field, a margin rule and a
 * 12dp corner radius. Rendered on the real page, their creams hold their edge
 * on structure instead of on fill — so the card is defined the way a sheet of
 * paper on a desk is, by what is printed on it, not by being a different colour
 * from the desk. D-088's two rejected escapes stay rejected: no border was
 * added and the page is still cream.
 *
 * That is also why `ground` is no longer a coin flip. A 'plain' variant would
 * be a fill with nothing on it, which on these stocks is genuinely the
 * invisible card D-088 warned about — and it was half of what lisum meant by
 * the backgrounds being too plain. Every cover is dotted now.
 *
 * The second half of the note — "多种颜色在一起" — is the wash. The stocks this
 * replaced put a butter wash on butter paper: one hue per card, which is
 * exactly why they read flat beside a cover whose cream ground carries a BLUE
 * cloud. Every pair here is a near-neutral or soft ground against a wash from a
 * different family.
 *
 * Held by the tests: ink ≥ 7:1 on both paper and wash, wash ≥ 12 ΔE from its
 * own paper and a genuinely different colour from it, dots ≥ 1.25:1 so the
 * structure that now carries the edge is actually visible.
 */
/** Warm near-black, the ink on every default stock. */
const DEFAULT_INK = '#3A2E26';

const DEFAULT_STOCKS: CoverPalette[] = [
  { paper: '#DBFFD5', dot: '#C4E2BD', secondary: '#6C6F5C', ink: DEFAULT_INK, accent: '#7E8272', wash: '#DCCBF2' },
  { paper: '#FFE1ED', dot: '#E3C8D1', secondary: '#736260', ink: DEFAULT_INK, accent: '#8A7674', wash: '#FCEEA0' },
  { paper: '#FFFFDB', dot: '#E4E3C3', secondary: '#797160', ink: DEFAULT_INK, accent: '#8D8674', wash: '#E7C9E8' },
  { paper: '#E7EDF9', dot: '#CFD2DB', secondary: '#6E6765', ink: DEFAULT_INK, accent: '#827B79', wash: '#FCEEA0' },
  { paper: '#F9F3FF', dot: '#DFD8E2', secondary: '#756B69', ink: DEFAULT_INK, accent: '#8A7F7D', wash: '#FCE0A8' },
  { paper: '#D5E7F3', dot: '#BFCDD6', secondary: '#65625F', ink: DEFAULT_INK, accent: '#787472', wash: '#F7D2B0' },
  { paper: '#F9CFDB', dot: '#DCB7C0', secondary: '#6C5855', ink: DEFAULT_INK, accent: '#816A67', wash: '#CDE8C4' },
  { paper: '#EDFFE7', dot: '#D4E2CC', secondary: '#716F62', ink: DEFAULT_INK, accent: '#85837A', wash: '#F3C6D6' },
  { paper: '#EDE7DB', dot: '#D4CDC2', secondary: '#6C6259', ink: DEFAULT_INK, accent: '#80766C', wash: '#BEE0F5' },
];

/**
 * The stock a post gets when nobody chose one, spread by the post's id.
 *
 * Not by post type any more, and that is the reversal lisum asked for on
 * 2026-09-15 after seeing the finished wall: "他们的文字的背景色是不一样的,
 * 更加五彩缤纷一些". He was right and the arithmetic says so. Two stocks per
 * type sounds like variety until you look at a real feed: almost every seeded
 * post is a `guide`, so almost every card drew one of two creams, and a wall
 * of them is one colour. The type is still on the card -- it is printed as the
 * rubric, and it still picks the mark and the sticker. What it no longer picks
 * is the colour, because colour was carrying a signal nobody reads and hiding
 * one everybody does.
 */
export function defaultStock(seed: number): CoverPalette {
  return DEFAULT_STOCKS[((seed % DEFAULT_STOCKS.length) + DEFAULT_STOCKS.length) % DEFAULT_STOCKS.length];
}

export const DEFAULT_STOCK_COUNT = DEFAULT_STOCKS.length;

/**
 * The composition a post gets when nobody chose one (D-146).
 *
 * The families gave the four layouts to authors, and almost no author uses
 * them: the wall is mostly seeded posts, which choose nothing, so the wall was
 * one composition drawn nine colours. Colour alone is what lisum had already
 * called too simple once.
 *
 * Shifted off a different part of the id than the stock, so a card's colour
 * and its composition are independent — pairing them would produce nine fixed
 * card designs instead of thirty-six, and a reader would learn the pairing
 * long before running out of feed.
 */
const DEFAULT_LAYOUTS: CoverLayout[] = ['journal', 'mono', 'plate', 'journal', 'poster'];

export function defaultLayout(seed: number): CoverLayout {
  const shifted = Math.floor(seed / DEFAULT_STOCKS.length);
  return DEFAULT_LAYOUTS[((shifted % DEFAULT_LAYOUTS.length) + DEFAULT_LAYOUTS.length) % DEFAULT_LAYOUTS.length];
}

/* ------------------------------------------------------------------ *
 * Template families (D-141)
 *
 * The stocks above are what a post gets when nobody chose anything, and they
 * are deliberately papery: a near-neutral ground carrying one wash. That is
 * one register, and one register is what lisum saw the limit of when he put a
 * Xiaohongshu recording beside ours on 2026-09-15.
 *
 * Theirs is not one register with more colours in it. Their composer offers
 * named FAMILIES, and each family carries its own colour set — I sampled them
 * out of the recording rather than guessing:
 *
 *   优雅几何 / 平实叙事  #F6CE72 #76CEFA #FAF29E #8AFA9A #BAFEC6 #AAE6FE
 *   黄昏手稿            #FAE6C6 #E2AAB2 #7E8AC6 #BAAA76
 *   (the inverted one)   paper #1E1E1E, headline #FAEA92
 *
 * Two families, two worlds. The first six are candy: chroma 30-60, all of them
 * light. The second four are dusty: same hues, a third of the chroma, and one
 * of them (#7E8AC6) is genuinely mid-tone. A card from one set can never be
 * mistaken for a card from the other, and THAT is what makes a wall of their
 * text notes look composed rather than random — not the individual colours.
 *
 * So the author picks a family and then a colour inside it, and the family
 * decides what that colour becomes. The rendered card is never the swatch: I
 * measured their green swatch #8AFA9A rendering as paper #DEFADE and their
 * blue #76CEFA as #DAEAFA — a 72% tint both times. Picking a strong colour and
 * being given its quiet tint is the whole trick, and it is why their bold
 * covers stay readable.
 * ------------------------------------------------------------------ */

function channels(hex: string): [number, number, number] {
  const v = hex.replace('#', '');
  return [
    parseInt(v.slice(0, 2), 16),
    parseInt(v.slice(2, 4), 16),
    parseInt(v.slice(4, 6), 16),
  ];
}

function toHex(rgb: number[]): string {
  return `#${rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** Mix `hex` toward `target` by t. t=0 keeps the colour, t=1 is the target. */
export function mix(hex: string, target: string, t: number): string {
  const a = channels(hex);
  const b = channels(target);
  return toHex(a.map((c, i) => c + (b[i] - c) * t));
}

export type CoverTemplateId =
  | 'notebook'
  | 'bold'
  | 'night'
  | 'manuscript'
  | 'mono'
  | 'rules'
  | 'blocks'
  | 'magazine'
  | 'vertical'
  // The packs (D-164): whole looks rather than colour rails. See COVER_PACKS.
  | 'journal'
  | 'candy'
  | 'stamp'
  | 'crayon'
  | 'mixtape'
  | 'sketch_max'
  | 'sketch_chloe'
  | 'sketch_sean'
  // A HELLO-I'M badge with the title written on it. Authors pick it; no persona wears it.
  | 'nametag'
  // A journaling collage: kraft, a taped slip, one public-domain plate on top. Authors pick it.
  | 'collage'
  // A weekly planner page: pink grid, a highlighter swipe, puffy stickers. Authors pick it.
  | 'planner';

/**
 * How a cover is composed — where the words sit and what else is on the card.
 *
 * Colour was the first axis and it is not enough on its own: four families in
 * four palettes still drew one picture four times, which is what lisum meant
 * on 2026-09-15 by 只是加上 emoji 太过于简单了. Their template rail is not a
 * colour rail — 优雅几何 and 黄昏手稿 and 逻辑结构 put the type in genuinely
 * different places on the page.
 *
 *  - `journal`   the page of a notebook: rubric top left, the sentence set
 *                from the top, a mark bleeding off the top right corner, a
 *                stamp down in the margin. What every cover drew until now.
 *  - `poster`    the sentence sits along the BOTTOM and the mark is enormous
 *                above it — their inverted card, where the title is low and
 *                the field above it is the design.
 *  - `plate`     the sentence centred on both axes between two hairlines,
 *                rubric centred above. No stamp: a plate is quiet or it is
 *                not a plate.
 */
export type CoverLayout =
  | 'journal'
  | 'poster'
  | 'plate'
  | 'mono'
  | 'rules'
  | 'blocks'
  | 'magazine'
  | 'vertical'
  // The mixtape sheet: a tilted title on a saturated field, the phrase on a
  // torn label held by tape (D-164).
  | 'zine'
  // A page out of a journal: a red margin rule, a tilted hand-set title, the
  // phrase on a sticky note or tape; the sketchbook packs' only layout.
  | 'journalpage';

export interface CoverTemplate {
  id: CoverTemplateId;
  /** Where the words sit on the card. */
  layout: CoverLayout;
  /** The colours an author may pick inside this family. */
  swatches: string[];
  /** Dots or a bare ground. Only the notebook keeps its dot field; the packs add theirs. */
  ground: CoverGround;
  /* ---- the packs (D-164); every field below is absent on the families ---- */
  /** Whole stocks, one per swatch, when the pack's colours are a measurement rather than a tint rule. */
  papers?: CoverPalette[];
  /** Compositions rotated across a pack's cards by the post's seed. */
  layouts?: CoverLayout[];
  /** How the marked phrase is drawn. */
  highlightStyle?: CoverHighlightStyle;
  /** Whether the mark is painted with the wash (behind the words) or the accent (a stroke beneath them). */
  highlightOn?: 'wash' | 'accent';
  /** How the stickers are drawn. */
  stickerStyle?: CoverStickerStyle;
  /** Faces the title may be set in, rotated by the seed; see lib/coverFonts.ts. */
  fonts?: CoverFace[];
  /** The face for labels, notes and the summary of a Latin post; none keeps the system face. */
  labelFont?: CoverFace;
  /**
   * The faces a Chinese title may be set in, rotated by the seed (D-166). The
   * prototype pairs each Latin face with a Chinese one (Rock Salt with Ma Shan
   * Zheng, Patrick Hand with Long Cang...); RN cannot fall back per glyph, so
   * the pairing is a list of its own chosen by the title's script.
   */
  cjkFonts?: CoverFace[];
  /** The summary's face when the summary is Chinese; none keeps the system face. */
  cjkLabelFont?: CoverFace;
  /** Marker doodles in the margins: colours ('ink' means the page's ink), how many, how strong. */
  doodles?: { colours: string[]; count: [number, number]; opacity: number };
  /** What else the reference page carries. */
  decor?: CoverDecor[];
  /** White edge around a die-cut or puffy sticker, in canvas units. */
  halo?: number;
  /** Stickers set this much larger than the families' stamp. */
  stickerBoost?: number;
  /** Whether the big faint mark behind the words is drawn. Families: yes. */
  watermark?: boolean;
  /**
   * Multiplier on the type size. A family that fills the card with colour has
   * to fill it with type as well, or the colour is just a large empty panel.
   */
  scale: number;
  /**
   * The share of the measure this layout's text actually gets.
   *
   * A layout that puts furniture beside the words — two rules, a padded block
   * — leaves them a narrower line, and the size ladder has to be told, exactly
   * as it has to be told about `scale`. The gallery showed this the moment
   * `rules` and `blocks` first rendered: both ended "five statutory ...",
   * because the rung had been chosen for a line 15% wider than the one drawn.
   */
  measure?: number;
  /**
   * Whether this family draws the highlighter rule at all.
   *
   * The dusk family does not, and that is a finding rather than a taste: I
   * searched the whole (tint, wash) space for a pair that keeps 7:1 ink on
   * BOTH the ground and the swipe while leaving the swipe visible against the
   * ground, and for a mid-tone stock like #7E8AC6 no such pair exists. Their
   * own dusk cards draw no highlighter either - the family's device is ruled
   * text on a tinted stock. A highlighter you cannot read through is not a
   * highlighter, so the family goes without one instead of faking it.
   */
  highlight: boolean;
}

/** The candy set, straight off their 优雅几何 and 平实叙事 rails. */
const BRIGHT_SWATCHES = ['#F6CE72', '#76CEFA', '#FAF29E', '#8AFA9A', '#BAFEC6', '#AAE6FE'];

/** Their 黄昏手稿 set: same hues at a third of the chroma. */
const DUSK_SWATCHES = ['#FAE6C6', '#E2AAB2', '#7E8AC6', '#BAAA76'];

/** The washes the papery stocks already use, so the notebook's row is its own. */
const NOTEBOOK_SWATCHES = ['#BEE0F5', '#FCEEA0', '#F7D2B0', '#CDE8C4', '#DCCBF2', '#F3C6D6'];

/**
 * 黑白极简 — the paper itself is the choice, including a black one.
 * Their own swatch row for this family is cream / white / black.
 */
const MONO_SWATCHES = ['#FBFAF7', '#F2EDE2', '#1A1A1A'];

/** 逻辑结构 — the swatch is the RULE, not the ground: crimson, bronze, blue. */
const RULE_SWATCHES = ['#B3121F', '#A67C2A', '#1668C8'];

/* ------------------------------------------------------------------ *
 * The packs (D-164)
 *
 * A family is a colour rail over one composition. A pack is a whole look —
 * paper, ground, type, how a phrase is marked, how a sticker is drawn, what
 * else lies on the page — reproduced from a reference: our own notebook, the
 * Xiaohongshu candy and crayon rails, makeyourownmixtape.com, and the three
 * Life is Strange journals. lisum reviewed them in
 * outputs/cover-asset-library-prototype on 2026-10-03 and on 2026-10-05 asked
 * for them as the post style, spread across the editorial accounts. Each
 * persona wears one pack (app/community/seeding.py), so a wall of seeded
 * posts reads as several hands rather than one template nine ways.
 *
 * The stocks are measurements and are tested as such (postCover.test.ts):
 * body ink 7:1 on the paper, the label ink 7:1 on the tape or note it is
 * written on, the rubric 4.5:1, the mark 8 ΔE clear of its ground.
 * ------------------------------------------------------------------ */

const PEN = '#1E1E1E';
const BALLPOINT = '#2B4C9B';
const TAPE = '#F2E7D6';
const TAPE_INK = '#2A1F1A';

/** The mixtape site's own red (#A01800, #8E1400 as the pattern tone), sampled; the others in its key. */
const MIXTAPE_FIELDS: CoverPalette[] = (
  [
    ['#A01800', '#8E1400', '#FFF4E6', '#F2B134'],
    ['#E8B030', '#D9A226', '#2A1F1A', '#A01800'],
    ['#135653', '#0F4A47', '#FFF4E6', '#F2B134'],
    ['#223A8C', '#1B2F78', '#FFF4E6', '#F26B5B'],
    ['#1A1A1A', '#2A2A2A', '#FFF4E6', '#F2B134'],
  ] as const
).map(([paper, pattern, ink, accent]) => ({
  paper,
  dot: pattern,
  secondary: mix(paper, ink, 0.85),
  ink,
  accent,
  wash: TAPE,
  washInk: TAPE_INK,
}));

/** Max's diary: cream paper, black pen, blue ballpoint, a yellow sticky note. */
const MAX_PAPERS: CoverPalette[] = (
  [['#F1E6CF', '#D9C9A8'], ['#EFE4D2', '#D6C7AC'], ['#F4EBD9', '#DCCDB0']] as const
).map(([paper, rule]) => ({
  paper,
  dot: rule,
  secondary: mix(paper, PEN, 0.72),
  ink: PEN,
  accent: BALLPOINT,
  wash: '#F6D34A',
  washInk: PEN,
}));

/** Chloe's journal: lined paper, a red margin rule, labels on white tape. */
const CHLOE_PAPERS: CoverPalette[] = (
  [['#EFE7C9', '#CFC4A0'], ['#EDE3C6', '#C9BC97'], ['#F0E9D2', '#D3C8A6']] as const
).map(([paper, rule]) => ({
  paper,
  dot: rule,
  secondary: mix(paper, '#2A2A2A', 0.72),
  ink: '#2A2A2A',
  accent: '#C8102E',
  wash: '#FFFFFF',
  washInk: '#2A2A2A',
}));

/** Sean's sketchbook: grey toned paper and graphite, nothing else. */
const SEAN_PAPERS: CoverPalette[] = (
  [['#D6D2CA', '#BFBBB3'], ['#DCD8D0', '#C5C1B9'], ['#CFCBC3', '#B8B4AC']] as const
).map(([paper, rule]) => ({
  paper,
  dot: rule,
  secondary: mix(paper, '#262626', 0.72),
  ink: '#262626',
  accent: '#262626',
  wash: mix(paper, '#262626', 0.16),
}));

const SECOND_MARK_IDS = ['mark-star', 'mark-sparkle', 'mark-heart', 'mark-arrow', 'mark-circle', 'mark-wave'];

/**
 * A packet of HELLO-I'M badges (after the betahaus posts lisum sent on
 * 2026-10-05). The paper is the same cream on every stock; what the author
 * picks is the colour of the front badge, so the swatch IS the badge.
 */
const NAMETAG_INK = '#161616';
const NAMETAG_PAPERS: CoverPalette[] = (
  [['#F3F0E8', '#1F4FD8'], ['#F3F0E8', '#D5232B'], ['#F3F0E8', '#1C8A4F']] as const
).map(([paper, badge]) => ({
  paper,
  dot: mix(paper, NAMETAG_INK, 0.1),
  secondary: mix(paper, NAMETAG_INK, 0.7),
  ink: NAMETAG_INK,
  accent: badge,
  // The sentence under the badge is marked in a tint of the badge's own colour;
  // the badge body itself is drawn in its own cream (coverPackParts).
  wash: mix(paper, badge, 0.3),
  washInk: NAMETAG_INK,
}));

/**
 * The collage grounds (2026-10-05, after the journaling tutorial lisum sent).
 * The author picks the ground; the words always sit on the same cream slip,
 * so ink and highlighter only have to work on one colour. `accent` is the
 * washi tape, `wash` the highlighter on the slip.
 */
const COLLAGE_INK = '#4A2F1E';
const COLLAGE_PAPERS: CoverPalette[] = (
  [
    ['#C49A6C', '#B0885C', '#D9B26A'],
    ['#AEB79B', '#9CA588', '#D59B8E'],
    ['#A7B7C2', '#94A5B1', '#E0B25C'],
    ['#3B3531', '#4A433E', '#C98F7A'],
  ] as const
).map(([paper, dot, tape]) => ({
  paper,
  dot,
  secondary: mix(COLLAGE_INK, '#F7F1E3', 0.2),
  ink: COLLAGE_INK,
  accent: tape,
  wash: '#EFD27E',
  washInk: COLLAGE_INK,
}));
/** The cream slip a collage writes on, whatever the ground around it. */
export const COLLAGE_SLIP = '#F7F1E3';
/** The hue a cutout must not have on each ground, by stock: brown on kraft vanishes, and so on. */
const COLLAGE_AVOID: (CutoutHue | null)[] = ['brown', 'green', 'blue', null];

/**
 * A weekly planner page, after the opening sequence of tvN's 최애의 사원
 * (undesignedmuseum, IG Db7AMPnzUti): pink grid paper, one yellow
 * highlighter swipe, puffy die-cut stickers, crayon doodles, handwriting.
 * The reel's film grade is stripped: whites measured #E0CFD3 are the paper
 * at #FBF0F2. Authors pick it in the composer; no persona wears it.
 */
const PLANNER_INK = '#2E2A33';
const PLANNER_PAPERS: CoverPalette[] = (
  [
    // paper, rule, ink, accent, wash
    ['#FBF0F2', '#EEBFC8', PLANNER_INK, '#5CB8E6', '#F6DB5E'], // pink planner grid, blue marker, highlighter
    ['#F8F5F7', '#BFCBEA', PLANNER_INK, '#E8484F', '#F6DB5E'], // blue-ruled notepaper, red crayon
    ['#D9E2F4', '#C3D0EA', '#22283A', '#F2C14E', '#FFFDF8'], // the blue card, lifted; the wash is a white slip
    ['#F5EADC', '#E6D5C0', PLANNER_INK, '#F08A96', '#F6DB5E'], // cream envelope, pink washi
  ] as const
).map(([paper, rule, ink, accent, wash]) => ({
  paper,
  dot: rule,
  secondary: mix(paper, ink, 0.72),
  ink,
  accent,
  wash,
  washInk: ink,
}));

export const COVER_PACK_IDS: CoverTemplateId[] = [
  'journal',
  'candy',
  'stamp',
  'crayon',
  'mixtape',
  'sketch_max',
  'sketch_chloe',
  'sketch_sean',
  'nametag',
  'collage',
  'planner',
];

export function isCoverPack(id: CoverTemplateId | null | undefined): boolean {
  return !!id && COVER_PACK_IDS.includes(id);
}

export const COVER_TEMPLATES: Record<CoverTemplateId, CoverTemplate> = {
  notebook: { id: 'notebook', layout: 'journal', swatches: NOTEBOOK_SWATCHES, ground: 'dotted', scale: 1, highlight: true },
  bold: { id: 'bold', layout: 'journal', swatches: BRIGHT_SWATCHES, ground: 'plain', scale: 1.16, highlight: true },
  night: { id: 'night', layout: 'poster', swatches: BRIGHT_SWATCHES, ground: 'plain', scale: 1.16, highlight: true },
  manuscript: { id: 'manuscript', layout: 'plate', swatches: DUSK_SWATCHES, ground: 'dotted', scale: 0.92, highlight: false },
  mono: { id: 'mono', layout: 'mono', swatches: MONO_SWATCHES, ground: 'plain', scale: 1.08, highlight: false },
  rules: { id: 'rules', layout: 'rules', swatches: RULE_SWATCHES, ground: 'plain', scale: 1, measure: 0.84, highlight: false },
  blocks: { id: 'blocks', layout: 'blocks', swatches: BRIGHT_SWATCHES, ground: 'plain', scale: 1.04, measure: 0.88, highlight: false },
  magazine: { id: 'magazine', layout: 'magazine', swatches: DUSK_SWATCHES, ground: 'plain', scale: 1, highlight: true },
  vertical: { id: 'vertical', layout: 'vertical', swatches: DUSK_SWATCHES, ground: 'dotted', scale: 1, highlight: false },

  // The notebook we already draw, finished: the nine stocks, the dot field,
  // the trailing highlighter, and stickers that are drawn rather than typed.
  journal: {
    id: 'journal', layout: 'journal', swatches: DEFAULT_STOCKS.map((p) => p.paper), papers: DEFAULT_STOCKS,
    ground: 'dotted', scale: 1, highlight: true, layouts: ['journal', 'plate', 'mono', 'journal', 'poster'],
    highlightStyle: 'bar', stickerStyle: 'puffy', halo: 0.3, watermark: true,
    fonts: ['playfair', 'caveat'], cjkFonts: ['mashan', 'serifsc'],
  },
  // Their candy rail: a strong colour given its quiet tint, the title on a
  // block of the colour itself, a tall display face where the script allows.
  candy: {
    id: 'candy', layout: 'poster', swatches: BRIGHT_SWATCHES, ground: 'plain', scale: 1.16, highlight: true,
    layouts: ['poster', 'blocks', 'journal', 'mono'], highlightStyle: 'block', stickerStyle: 'puffy',
    fonts: ['amatic', 'lobster'], cjkFonts: ['smiley', 'kuaile'], halo: 0.3, watermark: false,
  },
  // One ink, grid paper, a serif. Stickers lose their fill and become line
  // work, stamped rather than stuck; the phrase gets a brush stroke.
  stamp: {
    id: 'stamp', layout: 'plate', swatches: ['#FBFAF7', '#F2EDE2', '#EDE7DB', '#1A1A1A'], ground: 'grid', scale: 1.08,
    highlight: true, layouts: ['plate', 'rules', 'mono', 'plate'], highlightStyle: 'brush', stickerStyle: 'ink',
    fonts: ['playfair'], cjkFonts: ['serifsc', 'mashan', 'longcang'], cjkLabelFont: 'mashan', watermark: false,
  },
  // The dusk rail at mid-tone, with a crayon's misregistered second colour on
  // every sticker and a scribble under the phrase instead of a wash.
  crayon: {
    id: 'crayon', layout: 'journal', swatches: [...DUSK_SWATCHES, '#F6CE72'], ground: 'plain', scale: 0.92, highlight: true,
    highlightOn: 'accent', layouts: ['journal', 'magazine', 'blocks', 'journal'], highlightStyle: 'scribble',
    stickerStyle: 'crayon', fonts: ['kalam', 'patrick'], labelFont: 'patrick',
    cjkFonts: ['kuaile', 'zhimang', 'smiley', 'longcang'], cjkLabelFont: 'kuaile', decor: ['grain'], watermark: false,
  },
  // After makeyourownmixtape.com: one saturated field with a tone-on-tone
  // pattern, white painted capitals, cut-outs with a white edge, the phrase
  // on a torn label held by tape.
  mixtape: {
    id: 'mixtape', layout: 'zine', swatches: MIXTAPE_FIELDS.map((p) => p.paper), papers: MIXTAPE_FIELDS,
    ground: 'motif', scale: 1, highlight: true, layouts: ['zine'], highlightStyle: 'tape', stickerStyle: 'diecut',
    fonts: ['rocksalt', 'marker', 'caveat', 'lobster'], labelFont: 'grace', halo: 0.45, stickerBoost: 1.35,
    cjkFonts: ['mashan', 'zhimang', 'longcang'], cjkLabelFont: 'kuaile',
    doodles: { colours: ['#FFF4E6'], count: [2, 4], opacity: 0.22 }, watermark: false,
  },
  // Max's diary (Life is Strange): crumpled cream paper, a black pen, blue
  // ballpoint drawings, a strip of stamps, a torn scrap at the edge, a tab.
  sketch_max: {
    id: 'sketch_max', layout: 'journalpage', swatches: MAX_PAPERS.map((p) => p.paper), papers: MAX_PAPERS,
    ground: 'crumpled', scale: 1, highlight: true, layouts: ['journalpage'], highlightStyle: 'sticky',
    stickerStyle: 'ink', fonts: ['kalam', 'patrick', 'caveat'], labelFont: 'kalam', cjkFonts: ['kuaile', 'longcang'], cjkLabelFont: 'kuaile',
    doodles: { colours: [BALLPOINT], count: [3, 6], opacity: 0.85 }, decor: ['stamps', 'scrap', 'tab'], watermark: false,
  },
  // Chloe's journal (Before the Storm): spiral-bound lined paper, watercolour
  // splashes, a title cut out of magazines, neon stars, die-cut stickers.
  sketch_chloe: {
    id: 'sketch_chloe', layout: 'journalpage', swatches: CHLOE_PAPERS.map((p) => p.paper), papers: CHLOE_PAPERS,
    ground: 'ruled', scale: 1, highlight: true, layouts: ['journalpage'], highlightStyle: 'tape',
    stickerStyle: 'puffy', fonts: ['patrick', 'caveat', 'kalam'], labelFont: 'patrick', halo: 0.4,
    cjkFonts: ['longcang', 'zhimang', 'kuaile'], cjkLabelFont: 'longcang',
    doodles: { colours: ['#19E3FF', '#F7A6C9', '#6B6B6B'], count: [4, 7], opacity: 0.95 },
    decor: ['spiral', 'splash', 'ransom'], watermark: false,
  },
  // Sean's sketchbook (Life is Strange 2): grey toned paper, graphite only.
  sketch_sean: {
    id: 'sketch_sean', layout: 'journalpage', swatches: SEAN_PAPERS.map((p) => p.paper), papers: SEAN_PAPERS,
    ground: 'toned', scale: 1, highlight: true, layouts: ['journalpage'], highlightStyle: 'bar',
    stickerStyle: 'ink', fonts: ['patrick', 'kalam', 'caveat'], labelFont: 'patrick', cjkFonts: ['longcang', 'kuaile'], cjkLabelFont: 'longcang',
    doodles: { colours: ['ink'], count: [4, 8], opacity: 0.8 }, decor: ['grain'], watermark: false,
  },
  // A packet of HELLO-I'M badges: the title is the one line written on the
  // front badge, two more fan out behind it in the other colours. The badge
  // is the sticker, so the pack draws none, and the only picture is the words.
  // Authors pick it in the composer (lisum, 2026-10-05); no persona wears it.
  nametag: {
    id: 'nametag', layout: 'plate', swatches: NAMETAG_PAPERS.map((p) => p.accent), papers: NAMETAG_PAPERS,
    ground: 'plain', scale: 1, measure: 0.6, highlight: true, layouts: ['plate'], highlightStyle: 'bar',
    stickerStyle: 'ink', fonts: ['caveat', 'kalam', 'patrick'], labelFont: 'patrick', cjkFonts: ['kuaile', 'longcang'],
    cjkLabelFont: 'kuaile', decor: ['nametag'], watermark: false,
  },
  // A journaling collage, after the tutorial lisum sent (Bilibili BV1CJ411D7US): flat
  // materials underneath, one heavy colour on top at a third of the page, nothing
  // lined up. The heavy piece is a public-domain botanical plate cut out of its paper
  // (lib/coverCutouts.ts); the words sit on a cream slip held by washi tape, in brown
  // ink rather than black. Authors pick it in the composer; no persona wears it.
  collage: {
    id: 'collage', layout: 'journal', swatches: COLLAGE_PAPERS.map((p) => p.paper), papers: COLLAGE_PAPERS,
    ground: 'plain', scale: 1, highlight: true, layouts: ['journal'], highlightStyle: 'bar',
    stickerStyle: 'ink', fonts: ['caveat', 'kalam', 'patrick'], labelFont: 'patrick', cjkFonts: ['longcang', 'mashan'],
    cjkLabelFont: 'longcang', decor: ['collage', 'grain'], watermark: false,
  },
  // A weekly planner page (plan/cover-pack-planner-2026-10.md): the grid is
  // the paper's own rule, one highlighter bar, puffy stickers with a white
  // halo, crayon doodles in four colours. Authors pick it; no persona wears it.
  planner: {
    id: 'planner', layout: 'journalpage', swatches: PLANNER_PAPERS.map((p) => p.paper), papers: PLANNER_PAPERS,
    ground: 'grid', scale: 1, highlight: true, layouts: ['journalpage', 'journal'], highlightStyle: 'bar',
    stickerStyle: 'puffy', halo: 0.4, stickerBoost: 1.2,
    fonts: ['patrick', 'caveat', 'kalam'], labelFont: 'patrick', cjkFonts: ['kuaile', 'longcang'], cjkLabelFont: 'kuaile',
    doodles: { colours: ['#E8484F', '#F2A444', '#5CB8E6', '#F2C14E'], count: [3, 6], opacity: 0.9 },
    decor: ['tab'], watermark: false,
  },
};

export const COVER_TEMPLATE_IDS = Object.keys(COVER_TEMPLATES) as CoverTemplateId[];

/**
 * The colour the words are read against: the page for every family, the
 * slip on a collage. The contrast rules are about what is behind the text,
 * so they are measured against this and not against the ground.
 */
export function wordsGround(id: CoverTemplateId, palette: CoverPalette): string {
  return COVER_TEMPLATES[id].decor?.includes('collage') ? COLLAGE_SLIP : palette.paper;
}

export function isCoverTemplateId(value: unknown): value is CoverTemplateId {
  return typeof value === 'string' && value in COVER_TEMPLATES;
}

/** Warm near-black. The ink everywhere except the inverted family. */
const DAY_INK = '#3A2E26';

/**
 * The palette a family makes out of one swatch.
 *
 * Every number here was tuned against the contrast tests rather than chosen:
 * the wash sits BEHIND the sentence, so `contrast(ink, wash) >= 7` is what
 * decides how far each family may push its colour, and the families differ in
 * how far that is because their swatches start in different places.
 */
export function templatePalette(id: CoverTemplateId, swatchIndex: number): CoverPalette {
  const template = COVER_TEMPLATES[id];
  const n = template.swatches.length;
  const index = ((swatchIndex % n) + n) % n;
  const swatch = template.swatches[index];

  // A pack whose stocks are measurements carries them whole (D-164).
  if (template.papers) return template.papers[index];
  // The candy pack is the bold family's tint rule under a different look.
  if (id === 'candy') return templatePalette('bold', swatchIndex);

  if (id === 'notebook') {
    // The ground stays paper and the swatch is the highlighter — the existing
    // stocks' own arrangement, with the choice handed to the author.
    return {
      paper: '#F7F3E6', dot: '#DAD6CA', secondary: '#6A6862',
      ink: DAY_INK, accent: '#7C7765', wash: swatch,
    };
  }

  if (id === 'mono' || id === 'stamp') {
    // 黑白极简: the swatch IS the stock, black included. Everything else is
    // the same colour at different strengths -- a family with a second hue in
    // it is not this family. The stamp pack is this rule on grid paper.
    const dark = swatch === '#1A1A1A';
    const ink = dark ? '#F2EDE2' : '#111111';
    return {
      paper: swatch,
      dot: mix(swatch, ink, 0.12),
      secondary: mix(swatch, ink, dark ? 0.55 : 0.72),
      ink,
      accent: mix(swatch, ink, 0.55),
      wash: mix(swatch, ink, dark ? 0.24 : 0.14),
    };
  }

  if (id === 'rules') {
    // 逻辑结构: the swatch is the pair of rules that flank the sentence, not
    // the ground. The ground stays near-white so the rules can be as strong as
    // they are -- crimson at full strength on a tinted stock is a warning, not
    // a frame.
    return {
      paper: '#FBFAF7',
      dot: '#E4E1DC',
      // Darkened toward the ink rather than lightened toward the paper:
      // the bronze is the binding one, and a tint of it on near-white
      // came out at 2.5:1 -- a label nobody can read is not a label.
      secondary: mix(swatch, DAY_INK, 0.5),
      ink: DAY_INK,
      accent: swatch,
      wash: mix(swatch, '#FFFFFF', 0.84),
    };
  }

  if (id === 'blocks') {
    // 拼接色块: the sentence sits ON a solid block of colour rather than under
    // a highlighter. The block is the strongest thing on the card, so the
    // ground gives way to it entirely.
    const block = mix(swatch, '#FFFFFF', 0.12);
    return {
      paper: '#FEFDFB',
      dot: '#E8E5E0',
      secondary: mix('#FEFDFB', DAY_INK, 0.72),
      ink: DAY_INK,
      accent: swatch,
      wash: block,
    };
  }

  if (id === 'magazine') {
    // 杂志先锋: a pale stock, one strong accent spent on the chapter mark and
    // the rule under it, and the sentence set plain beneath.
    const paper = mix(swatch, '#FFFFFF', 0.88);
    return {
      paper,
      dot: mix(paper, DAY_INK, 0.1),
      secondary: mix(paper, DAY_INK, 0.72),
      ink: DAY_INK,
      accent: mix(swatch, DAY_INK, 0.2),
      // 0.45, which is the one tint that keeps ink at 7:1 on all four of
      // the dusk swatches AND stays 8 deltaE clear of its own pale stock.
      wash: mix(swatch, '#FFFFFF', 0.45),
    };
  }

  if (id === 'vertical') {
    // 札记集尘: their vertical family renders mid-tone, not near-white -- I
    // measured one of their cards at #AECAE6. Same tint as the manuscript.
    const paper = mix(swatch, '#FFFFFF', 0.5);
    return {
      paper,
      dot: mix(paper, DAY_INK, 0.12),
      secondary: mix(paper, DAY_INK, 0.82),
      ink: DAY_INK,
      accent: mix(swatch, DAY_INK, 0.35),
      wash: paper,
    };
  }

  if (id === 'night') {
    // Their inverted card: near-black stock, the swatch as the headline. The
    // wash cannot be the swatch here — it would erase the words it sits under
    // — so it is the swatch dropped most of the way to the stock, which reads
    // as a lit band rather than a highlighter.
    return {
      paper: '#1E1E1E',
      dot: mix('#1E1E1E', '#FFFFFF', 0.16),
      secondary: mix(swatch, '#1E1E1E', 0.32),
      ink: swatch,
      accent: swatch,
      wash: mix(swatch, '#1E1E1E', 0.88),
    };
  }

  // bold and manuscript: the card IS the colour. 0.72 is their measured tint
  // for the candy set; the dusk set stays twice as coloured (0.50) because it
  // starts at a third of the chroma - their own dusk cards render mid-tone,
  // and a dusk swatch tinted to 0.72 is just off-white. 0.50 is the lowest
  // tint that still clears 7:1 ink on all four (7.70 at the periwinkle).
  const whiten = id === 'bold' ? 0.72 : 0.5;
  const paper = mix(swatch, '#FFFFFF', whiten);
  return {
    paper,
    dot: mix(paper, DAY_INK, 0.12),
    secondary: mix(paper, DAY_INK, 0.82),
    ink: DAY_INK,
    accent: mix(swatch, DAY_INK, 0.3),
    // A highlighter has to be visible against the ground it is drawn on, so on
    // a coloured ground it is the swatch near full strength. The dusk family
    // draws none at all (see CoverTemplate.highlight), and its wash is its own
    // paper so nothing can accidentally paint with it.
    wash: id === 'bold' ? mix(swatch, '#FFFFFF', 0.14) : paper,
  };
}

/** Scripts that do not put spaces between words. */
const NO_SPACE_BREAK = /[぀-ヿ㐀-䶿一-鿿豈-﫿가-힯]/;

/**
 * Roughly how wide a string is, in ems, without measuring anything.
 *
 * A real measurement pass would mean a layout round-trip inside a recycled
 * list cell. The estimate only has to be good enough to choose between four
 * size rungs, and it is: CJK glyphs are square, Latin averages about half an
 * em, and spaces are narrower still.
 */
export function estimateEm(text: string): number {
  let em = 0;
  for (const ch of text) {
    if (NO_SPACE_BREAK.test(ch)) em += 1;
    else if (ch === ' ') em += 0.26;
    else if (/[ilj.,:;'!|]/.test(ch)) em += 0.28;
    else if (/[A-ZÄÖÜ0-9@#%WM]/.test(ch)) em += 0.62;
    else em += 0.5;
  }
  return em;
}

/**
 * The system faces set their bold wider than estimateEm's model: Roboto Bold
 * broke the emulator's summaries where 1.06-1.10x predicts, and Segoe UI Bold
 * measured 1.03-1.12x on our titles.
 */
const SYSTEM_BOLD_WIDTH = 1.12;

/**
 * Android's optimal line breaker and pixel rounding leave a line less room
 * than the arithmetic does: "first payslip is" measured 104.4px in the display
 * face and did not fit a 104.5px line on the emulator.
 */
const LINE_SLACK = 0.97;

/**
 * How wide the text sets, in ems of the size it is set at: a bundled family's
 * own Latin advances (read from the font files), a full em for Han, kana and
 * Hangul, the estimate for the rest. Null is the system stack, in bold.
 */
export function textEm(text: string, family: string | null, track = 0): number {
  let em = 0;
  for (const ch of text) {
    const measured = family ? familyAdvance(family, ch.codePointAt(0) ?? 0) : undefined;
    em += (measured ?? (NO_SPACE_BREAK.test(ch) ? 1 : estimateEm(ch) * SYSTEM_BOLD_WIDTH)) + track;
  }
  return em;
}

/** A line breaks between any two Han, kana or Hangul glyphs, and at spaces everywhere else. */
const WRAP_UNIT = /[぀-ヿ㐀-䶿一-鿿豈-﫿가-힯]|[^぀-ヿ㐀-䶿一-鿿豈-﫿가-힯]+/g;

/**
 * How many lines the text wraps into, wrapped the way Android and the browser
 * do it: word after word, and a word that would cross the edge starts the next
 * line. Total width over line width undercounts it, because the word pushed
 * down wastes the end of the line it left; on a card two words wide that is a
 * whole line (the Android emulator, 2026-10-05: a candy title counted as three
 * lines set in four and pushed its summary off the card).
 */
export function wrappedLines(text: string, family: string | null, fontPx: number, widthPx: number, track = 0): number {
  if (fontPx <= 0 || widthPx <= 0) return 0;
  return wrapCount(
    text,
    (unit) => textEm(unit, family, track),
    textEm(' ', family, track),
    (widthPx * LINE_SLACK) / fontPx,
  );
}

/** The wrap itself, in ems: `measure` gives a unit's width, `spaceEm` the gap between words. */
export function wrapCount(text: string, measure: (unit: string) => number, spaceEm: number, lineEm: number): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || lineEm <= 0) return 0;
  let lines = 1;
  let used = 0;
  for (const word of words) {
    (word.match(WRAP_UNIT) ?? []).forEach((unit, index) => {
      const em = measure(unit);
      const gap = index === 0 && used > 0 ? spaceEm : 0;
      if (used > 0 && used + gap + em > lineEm) {
        lines += 1;
        used = 0;
      } else {
        used += gap;
      }
      if (used === 0 && em > lineEm) {
        // Wider than a whole line: broken where it has to be.
        const extra = Math.ceil(em / lineEm) - 1;
        lines += extra;
        used = em - extra * lineEm;
      } else {
        used += em;
      }
    });
  }
  return lines;
}

/**
 * A cut-out scrap's width, in ems of the scrap's size: its glyph in the system
 * bold at nine tenths, plus the scrap's padding and margins. "Registering"
 * averages 0.75 a glyph; the 0.64 it was once assumed to be let its last
 * scrap run off a 148dp card.
 */
export function ransomScrapEm(text: string): number {
  return textEm(text, null) * 0.9 + Array.from(text).length * 0.28;
}

/** How much of the cover a row of scraps may take: the page's column, less a little for their tilt. */
export const RANSOM_LINE = 0.78;

/** The longest unbreakable run — German compounds decide the size on their own. */
function longestTokenEm(text: string): number {
  if (NO_SPACE_BREAK.test(text)) return 1;
  return text.split(/\s+/).reduce((max, token) => Math.max(max, estimateEm(token)), 0);
}

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
}

/**
 * Bigram overlap runs lower than word overlap for the same amount of
 * repetition: two Chinese sentences on one subject share a couple of
 * two-character compounds where two English ones would share whole words. The
 * divisor puts both measures on one scale so a single threshold governs both.
 *
 * 0.8 is set by the real case rather than picked. 「从机场进城」against
 * 「进城最快的是机场快线」shares 机场 and 进城 — two of the title's four
 * bigrams, a raw 0.50 — and that pair has to land above the 0.6 limit, because
 * it is the same sentence twice.
 */
const CJK_OVERLAP_SCALE = 0.8;

/** Overlapping character pairs — the unit of comparison when there are no words. */
function bigrams(text: string): Set<string> {
  const chars = Array.from(normalise(text).replace(/\s+/g, ''));
  const out = new Set<string>();
  for (let i = 0; i < chars.length - 1; i += 1) out.add(chars[i] + chars[i + 1]);
  return out;
}

function shareOf(candidate: Set<string>, reference: Set<string>): number {
  if (reference.size === 0 || candidate.size === 0) return 0;
  let shared = 0;
  candidate.forEach((item) => {
    if (reference.has(item)) shared += 1;
  });
  return shared / reference.size;
}

/**
 * How much of the candidate the title already said.
 *
 * Two measures, because the two scripts we serve most do not share a notion of
 * a word.
 *
 * For spaced scripts: distinct words of four letters or more, over the title's
 * own word count. An earlier version counted every occurrence of every word
 * over three letters and divided by whichever side was shorter, so a short
 * title and a long sentence sharing nothing but three instances of "the"
 * scored a perfect 1.0 — and the cover rendered blank, its only candidate
 * discarded as an echo. Function words are exactly what two sentences on one
 * subject share without either repeating the other.
 *
 * For Chinese, Japanese and Korean: character bigrams. Splitting on whitespace
 * turns a Chinese title into one long token that matches nothing, so the echo
 * test simply never fired — the same blind spot the backend's topic spacing
 * has (D-086). Bigrams need no dictionary and no segmenter: 「从机场进城」and
 * 「进城最快的是机场快线」share 机场 and 进城, which is what makes them the same
 * sentence twice. The threshold is higher than the word one because adjacent
 * characters recur far more readily than whole words do.
 */
function titleOverlap(candidate: string, title: string): number {
  if (NO_SPACE_BREAK.test(title) || NO_SPACE_BREAK.test(candidate)) {
    return shareOf(bigrams(candidate), bigrams(title)) / CJK_OVERLAP_SCALE;
  }
  const titleWords = new Set(normalise(title).split(' ').filter((w) => w.length >= 4));
  const words = new Set(normalise(candidate).split(' ').filter((w) => w.length >= 4));
  return shareOf(words, titleWords);
}

/**
 * Split a paragraph into sentences.
 *
 * The suppressions are not hypothetical. Splitting naively on ". " turned real
 * seeded German into covers reading "103, 13053 Berlin." and "Die
 * Stempelhefte können bis spätestens 22." — an address fragment and a severed
 * date. A full stop is only a sentence end when what follows starts a new one.
 */
export function splitSentences(paragraph: string): string[] {
  const out: string[] = [];
  let start = 0;
  const chars = Array.from(paragraph);
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (!'.!?。！？…'.includes(ch)) continue;
    const before = chars[i - 1] ?? '';
    const rest = chars.slice(i + 1).join('');
    const next = rest.replace(/^\s+/, '').charAt(0);
    const isCjkStop = '。！？'.includes(ch);
    if (!isCjkStop) {
      // "1:1250." / "22." — an ordinal or a figure, not a sentence end. Only
      // when the whole preceding token is numeric, though: the first version
      // tested the single character before the stop, so "…FEX, S9, S45." never
      // ended a sentence, the paragraph after it was swallowed into one long
      // run, and the cover went blank because that run restated the title.
      const priorToken = chars.slice(start, i).join('').split(/[\s(]/).pop() ?? '';
      if (/^\d+(?:[.,:]\d+)*$/.test(priorToken)) continue;
      // "Str. 103" / "Nr. 5" — a number after it belongs to the same phrase.
      if (/\d/.test(next)) continue;
      // A lowercase continuation is an abbreviation, not a new sentence.
      if (next && next === next.toLowerCase() && next !== next.toUpperCase()) continue;
      // Only a space (or the end) closes a sentence in a spaced script.
      if (next && !/\s/.test(rest.charAt(0))) continue;
    }
    const sentence = chars.slice(start, i + 1).join('').trim();
    if (sentence) out.push(sentence);
    start = i + 1;
  }
  const tail = chars.slice(start).join('').trim();
  if (tail) out.push(tail);
  return out;
}

const MIN_EM = 9;
const OVERLAP_LIMIT = 0.6;

/**
 * Whether a paragraph is the credit block rather than prose.
 *
 * The seeders append attribution after a blank line — "Source: …", "Photo: …",
 * "Details & registration: …" — joined by single newlines, so the whole block
 * arrives as one trailing paragraph in which every line is a short label, a
 * colon and a value. Matching that shape rather than the word "Source" is the
 * only reason the rule survives translation into 106 languages.
 */
export function isCreditBlock(paragraph: string): boolean {
  const lines = paragraph.split('\n').map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return false;
  return lines.every((line) => /^[^:]{1,40}:\s*\S/.test(line));
}

/**
 * The sentence the cover prints, or '' when the post has none worth lifting.
 *
 * Every prose paragraph is in scope, not only the first: the seeded bodies put
 * each sentence in its own paragraph, and the sentence worth lifting is
 * usually not the opening one — the opening one is where the title gets
 * paraphrased.
 */
export function pickKeyLine(body: string, title: string): string {
  const prose = (body ?? '')
    .split(/\n\s*\n/)
    .filter((paragraph) => paragraph.trim() && !isCreditBlock(paragraph))
    .join(' ')
    .replace(/\bhttps?:\/\/\S+/gi, '')
    .replace(/\bwww\.\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!prose) return '';

  const candidates = splitSentences(prose);
  let best = '';
  let bestScore = -Infinity;
  // Second choice, taken only when nothing clears the length ceiling. A
  // sentence too long for six lines gets clipped, which is a visible and
  // honest failure; shrinking the type until it fits is neither.
  let overlong = '';
  let overlongScore = -Infinity;

  candidates.forEach((sentence, index) => {
    const em = estimateEm(sentence);
    if (em < MIN_EM) return;
    if (titleOverlap(sentence, title) >= OVERLAP_LIMIT) return;
    const first = Array.from(sentence)[0] ?? '';
    if (/[\d\p{P}]/u.test(first)) return;
    if (first === first.toLowerCase() && first !== first.toUpperCase()) return;

    let score = 0;
    // A sentence carrying a time, a price or a duration is the one worth
    // lifting out of a guide — it is the part a reader acts on.
    if (/\d{1,2}[:.]\d{2}|\d+\s?(EUR|€|min|Uhr|km|%)|\b(19|20)\d{2}\b/i.test(sentence)) score += 2;
    if (em >= 16 && em <= 40) score += 2;
    const digits = (sentence.match(/\d/g) ?? []).length / Math.max(1, sentence.length);
    if (digits > 0.22) score -= 3;
    // A sentence whose longest word cannot fit even the smallest rung's line
    // will be broken mid-word by every renderer we target, so prefer any
    // rival. The bound is the rung's own line, not a number that looks about
    // right: 11 left a gap from 9.26 to 11 in which the penalty never fired,
    // and "Berufsqualifikationen" measures 9.74 — the screenshot that started
    // this investigation was sitting inside the gap, not outside the rule.
    if (longestTokenEm(sentence) > MAX_TOKEN_EM) score -= 4;
    // The opening sentence is the one most likely to paraphrase the title even
    // when it clears the overlap test outright.
    if (index === 0) score -= 2;

    if (em > MAX_EM) {
      if (score > overlongScore) {
        overlongScore = score;
        overlong = sentence;
      }
      return;
    }
    if (score > bestScore) {
      bestScore = score;
      best = sentence;
    }
  });

  return best || overlong;
}

/**
 * Size bands. Four rungs, never anything between them.
 *
 * The floor is 13dp at any canvas width — a floor is a floor, and a cover
 * whose type shrinks to fit is a cover that has stopped being readable in the
 * hand. A sentence too long for the smallest rung is clipped at a word, which
 * is the honest failure.
 */
/**
 * The text block is 12u wide, so a line holds (12/18)/sizeRatio ems. That
 * ratio is independent of the canvas width, which is why a rung's capacity can
 * be a constant even though every device is a different size.
 */
export const MEASURE_UNITS = 12 / 18;

/**
 * How much of a line's width word-wrap actually uses.
 *
 * The first version of this file assumed all of it, and the second card in the
 * feed clipped by five characters — a sentence measuring 33em inside a rung
 * whose lines summed to 40em. Wrapping breaks at spaces, so every line gives
 * back up to a word, and across five lines that is a quarter of the block. 78%
 * is measured against the seeded English and German bodies; German packs worse
 * than English and is what sets it.
 */
export const PACKING = 0.78;

type Rung = {
  sizeRatio: number;
  leading: number;
  maxLines: number;
  capacityEm: number;
  lineEm: number;
};

const RUNGS: Rung[] = [
  { sizeRatio: 0.115, leading: 1.16, maxLines: 3 },
  { sizeRatio: 0.098, leading: 1.24, maxLines: 4 },
  { sizeRatio: 0.082, leading: 1.32, maxLines: 5 },
  // Five, not six. The text block is 10u tall (4u to 14u) = 102.5dp at a
  // 184.5dp canvas, and six lines at this rung need 110dp — the sentence
  // would have run into the bottom margin, which the canon does not allow to
  // be borrowed from.
  { sizeRatio: 0.072, leading: 1.38, maxLines: 5 },
].map((rung) => ({
  ...rung,
  // Derived, not chosen. Hand-picked boundaries were what let the clipping
  // through: they looked reasonable and had no relationship to the geometry
  // they were supposed to describe.
  capacityEm: (MEASURE_UNITS / rung.sizeRatio) * rung.maxLines * PACKING,
  // What one line of this rung holds. A token wider than this cannot wrap and
  // gets broken mid-word by every renderer we target.
  lineEm: MEASURE_UNITS / rung.sizeRatio,
}));

/** Past the last rung's capacity a cover clips, which is the honest failure. */
const MAX_EM = RUNGS[RUNGS.length - 1].capacityEm;

/**
 * Past this a word cannot wrap at any rung, so no size choice can save it and
 * the renderer will break it mid-word with no hyphen.
 *
 * That break is where this stops. Hyphenating it properly needs a dictionary:
 * iOS exposes no hyphenation control on Text at all, Android's uses the
 * *device* locale rather than the text's — a German post on a Turkish phone
 * would get Turkish patterns — and react-native-web drops the prop silently,
 * so the fix would be invisible in the gallery the project reviews UI in.
 * Injecting soft hyphens by hand is worse still: a hyphen is an assertion
 * about where a word divides, and in German a wrong one changes what the word
 * appears to say, to readers whose German is weak and who are trying to look
 * the word up. A break with no hyphen reads as the layout engine losing, which
 * is true. The ordering the code follows is: choose a sentence that does not
 * need hyphenating, then break it without a hyphen, and never hyphenate it
 * wrongly.
 */
const MAX_TOKEN_EM = RUNGS[RUNGS.length - 1].lineEm;

/** Where a clause ends, across the scripts the app ships. */
const CLAUSE_BREAK = ',，、;；:：—–';
/** Trailing marks a marker pen would stop short of. */
const TAIL_MARKS = '.。!！?？,，、;；:： ';

/**
 * A line shorter than this is already emphatic and gets no wash.
 *
 * Highlighting half of a six-word sentence does not read as emphasis, it reads
 * as a second colour. The shortest sentences land on the largest rung, where
 * the type is doing the emphasis on its own.
 */
const MIN_EM_FOR_WASH = 14;
/** A wash over most of the line is a fill; under a fifth is a smudge. */
const WASH_MIN_SHARE = 0.12;
const WASH_MAX_SHARE = 0.55;

/** Walk back from the end until `targetEm` is covered; returns the start index. */
function startOfTrailingEm(line: string, targetEm: number): number {
  let em = 0;
  let index = line.length;
  while (index > 0 && em < targetEm) {
    index -= 1;
    em += estimateEm(line[index]);
  }
  return index;
}

/**
 * The phrase the highlighter goes under.
 *
 * It takes the tail of the sentence rather than hunting for a keyword, and
 * that is the whole idea: the payoff of a sentence is at its end in every
 * language the app ships, whereas "the important word" is a semantic judgment
 * no client-side heuristic makes well in 106 of them. A wash on the last
 * clause reads as someone underlining while they read. A wash on a word an
 * algorithm guessed at reads as a machine that has misunderstood the sentence.
 *
 * Preference order: the final clause, if a break leaves one of a usable size;
 * otherwise the trailing third, snapped back to a word boundary in the scripts
 * that have words. Returns null rather than forcing one, because no wash is a
 * perfectly good cover and a badly placed one is not.
 */
export function pickHighlight(keyLine: string, maxEm = Infinity): CoverHighlight | null {
  const line = keyLine.trim();
  const total = estimateEm(line);
  if (!line || total < MIN_EM_FOR_WASH) return null;

  let start = -1;
  for (let i = line.length - 1; i > 0; i -= 1) {
    if (!CLAUSE_BREAK.includes(line[i])) continue;
    let candidate = i + 1;
    while (candidate < line.length && line[candidate] === ' ') candidate += 1;
    const share = estimateEm(line.slice(candidate)) / total;
    if (share >= WASH_MIN_SHARE && share <= WASH_MAX_SHARE) start = candidate;
    break;
  }

  if (start < 0) {
    start = startOfTrailingEm(line, total * 0.32);
    // Snap onto a word, where there are words. Landing mid-word paints half a
    // token and is the single most obviously generated thing a cover could do.
    //
    // Backwards first, forwards when backwards overshoots. A long compound
    // straddling the target pulls the whole word in, and in German that word
    // can be most of the sentence — "Aufenthaltstitel für diesen Weg" is 64%
    // of its line, which is a panel rather than a wash. Dropping the compound
    // and washing what follows it is the better of the two readings, and
    // refusing outright (what this did first) threw away a usable one.
    if (!NO_SPACE_BREAK.test(line)) {
      const back = line.lastIndexOf(' ', start);
      const snapped = back > 0 ? back + 1 : start;
      if (estimateEm(line.slice(snapped)) / total <= WASH_MAX_SHARE) {
        start = snapped;
      } else {
        const forward = line.indexOf(' ', start);
        start = forward > 0 ? forward + 1 : snapped;
      }
    }
  }

  let end = line.length;
  while (end > start && TAIL_MARKS.includes(line[end - 1])) end -= 1;

  // The rule is drawn under a block that holds one line, so a phrase wider
  // than a line walks forward to the next word until it fits. A shorter tail
  // is still a tail. Refusing instead would leave most covers unmarked: at the
  // smallest rung a line holds about nine ems, and a final clause is regularly
  // longer than that.
  // Measured through to the end of the line, not to `end`: whatever trails the
  // phrase is set beside it and takes width from the same line. Leaving the
  // full stop out of the sum cost the phrase its last word to an ellipsis.
  const noWords = NO_SPACE_BREAK.test(line);
  while (start < end && estimateEm(line.slice(start)) > maxEm) {
    if (noWords) {
      start += 1;
      continue;
    }
    const next = line.indexOf(' ', start);
    if (next < 0 || next + 1 >= end) break;
    start = next + 1;
  }

  const span = line.slice(start, end);
  const share = estimateEm(span) / total;
  // `before` must survive: a wash over the entire line is a coloured panel.
  if (!span.trim() || !line.slice(0, start).trim()) return null;
  if (share < WASH_MIN_SHARE || share > WASH_MAX_SHARE) return null;

  return { before: line.slice(0, start), span, after: line.slice(end) };
}

/**
 * The stamp in the margin.
 *
 * Keyed off `odyssey_slug` and `post_type`, never off the words on the cover.
 * The cover is translated per reader at request time, so an English keyword
 * list would match for English readers and silently give everyone else the
 * fallback — the failure would be invisible in the language the project
 * reviews UI in. A slug is the same string in all 106.
 */
const SLUG_STICKERS: [RegExp, string][] = [
  [/recognition|qualification/, '📜'],
  [/study|graduate|university|school|kita/, '🎓'],
  [/vocational|training|ausbildung/, '🔧'],
  [/blue_card|opportunity|visa|residence|permit|anmeldung|einbuergerung/, '🛂'],
  [/family|reunification|child/, '👪'],
  [/salary|tax|bank|money|schufa|gez|insurance|wise/, '💶'],
  [/job|application|work|employment|contract|business/, '💼'],
  [/health|doctor|medical|checkup/, '🩺'],
  [/language|german|vhs|exchange/, '🗣️'],
  [/housing|apartment|ummeldung|sim|bvg|ticket|airport|transit/, '🔑'],
  [/food|market|museum|flea|boat|tour|sight|sport|volunteer/, '🌿'],
];

/**
 * The backend's closed theme vocabulary, which is what a user post has instead
 * of a slug.
 *
 * lisum asked for a sticker chosen from what the author wrote. Matching the
 * author's words on the client cannot do that: the cover is translated per
 * reader, so an English keyword list matches for English readers and hands
 * everyone else the fallback, invisibly. The classification already exists
 * server-side though — `community_posts.theme`, written deterministically by
 * the seeding lanes and by the AI enrichment pass for everything else (D-096),
 * from the ORIGINAL text, once. Fourteen tokens, identical in all 106 locales.
 *
 * It is also the list to commission artwork against when these become drawn
 * stickers rather than emoji: fourteen, plus the handful of slug specials.
 */
const THEME_STICKERS: Record<string, string> = {
  startup: '🚀',
  career: '💼',
  bureaucracy: '📋',
  housing: '🔑',
  money: '💶',
  health: '🩺',
  transport: '🚲',
  food_drink: '🍽️',
  culture: '🎭',
  places: '📍',
  education: '🎓',
  language: '🗣️',
  social: '👋',
  shopping: '🛍️',
};

const TYPE_STICKERS: Record<string, string> = {
  guide: '🧭',
  question: '💬',
  recommendation: '✨',
  experience: '🌱',
  warning: '⚠️',
};

export function coverSticker(
  postType: string,
  odysseySlug?: string | null,
  theme?: string | null,
): string | null {
  // Slug first: it is the most specific thing a post can carry, and a post that
  // has one is about that step rather than about its theme in general.
  const slug = (odysseySlug || '').toLowerCase();
  if (slug) {
    for (const [pattern, emoji] of SLUG_STICKERS) {
      if (pattern.test(slug)) return emoji;
    }
  }
  const themed = THEME_STICKERS[(theme || '').toLowerCase()];
  if (themed) return themed;
  return TYPE_STICKERS[postType] ?? null;
}

/**
 * The big mark behind the text.
 *
 * Typographic, not the sticker enlarged. The first attempt was exactly that —
 * the emoji at eleven times the size and a tenth of the opacity — and a faded
 * picture is not the same thing as a grey mark: a washed-out banknote still
 * reads as a banknote, sits behind the words as a second image competing with
 * them, and keeps its own hue no matter how faint. A glyph takes `palette.dot`
 * and is therefore actually grey, actually flat, and actually stock.
 *
 * Only the themes with an honest mark get one. The rest take the epigraph's
 * own quotation mark, which is not a fallback so much as the literal truth
 * about the card: it prints one sentence lifted out of a longer post. Nothing
 * here is outside Latin-1 and General Punctuation, so every platform has it in
 * text presentation — an emoji-presented glyph would come back coloured on
 * some devices and grey on others, which is the bug this is fixing.
 */
const SLUG_MARKS: [RegExp, string][] = [
  [/recognition|qualification/, '§'],
  [/salary|tax|bank|money|schufa|gez|insurance|wise/, '€'],
  [/blue_card|opportunity|visa|residence|permit|anmeldung|ummeldung|einbuergerung/, '→'],
  [/job|application|work|employment|contract|business/, '¶'],
  [/health|doctor|medical|checkup/, '+'],
];

const TYPE_MARKS: Record<string, string> = { question: '?', warning: '!' };

/* ------------------------------------------------------------------ *
 * Drawn stickers (D-164)
 *
 * The packs draw their own stickers — lib/coverStickers.ts, our geometry
 * under our standard — instead of setting a system emoji. Which one a card
 * wears is chosen the same way the emoji was: from the slug first, then the
 * backend's theme, then the post type, so it is identical in every locale.
 * Candidates rather than one id, rotated by the seed, so a column of `places`
 * guides is not a column of identical pins. Faces reach a card only through
 * its type: an experience or a question has a person in it, a museum guide
 * does not.
 * ------------------------------------------------------------------ */
const SLUG_STICKER_IDS: [RegExp, string[]][] = [
  [/recognition|qualification/, ['obj-stamp', 'obj-cap']],
  [/study|graduate|university|school|kita/, ['obj-cap', 'mark-check', 'obj-speech']],
  [/vocational|training|ausbildung/, ['obj-signpost', 'obj-cap']],
  [/blue_card|opportunity|visa|residence|permit|anmeldung|einbuergerung/, ['obj-envelope', 'obj-stamp', 'mark-check']],
  [/family|reunification|child/, ['obj-people', 'mark-heart']],
  [/salary|tax|bank|money|schufa|gez|insurance|wise/, ['obj-coin', 'mark-bang', 'obj-bag']],
  [/job|application|work|employment|contract|business/, ['obj-signpost', 'obj-lamp', 'mark-arrow']],
  [/health|doctor|medical|checkup/, ['obj-cross', 'mark-check']],
  [/language|german|vhs|exchange/, ['obj-speech', 'mark-sparkle', 'obj-cap']],
  [/housing|apartment|ummeldung|sim|bvg|ticket|airport|transit/, ['obj-key', 'obj-house', 'obj-tram']],
  [/food|market|museum|flea|boat|tour|sight|sport|volunteer/, ['obj-pin', 'obj-ticket', 'obj-coffee']],
];

const THEME_STICKER_IDS: Record<string, string[]> = {
  places: ['obj-pin', 'obj-tower', 'mark-star', 'obj-ticket'],
  language: ['obj-speech', 'mark-sparkle', 'obj-cap'],
  culture: ['obj-ticket', 'mark-star', 'obj-coffee'],
  startup: ['obj-lamp', 'mark-arrow', 'obj-signpost'],
  education: ['obj-cap', 'mark-check', 'obj-speech'],
  health: ['obj-cross', 'mark-check'],
  transport: ['obj-tram', 'obj-bike', 'mark-arrow'],
  food_drink: ['obj-coffee', 'obj-pretzel', 'mark-heart'],
  housing: ['obj-key', 'obj-house', 'mark-check'],
  bureaucracy: ['obj-stamp', 'obj-envelope', 'mark-bang'],
  money: ['obj-coin', 'mark-bang', 'obj-bag'],
  social: ['obj-people', 'mark-heart', 'obj-coffee'],
  shopping: ['obj-bag', 'obj-coin', 'mark-sparkle'],
  career: ['obj-signpost', 'obj-cap', 'mark-arrow'],
};

const TYPE_STICKER_IDS: Record<string, string[]> = {
  question: ['face-wow', 'mark-circle', 'obj-speech'],
  warning: ['mark-bang', 'face-sweat', 'mark-arrow'],
  experience: ['face-grin', 'mark-heart', 'face-wink', 'obj-coffee', 'mark-sparkle', 'obj-tram', 'face-love'],
  recommendation: ['mark-star', 'face-love', 'obj-pin'],
  guide: ['obj-signpost', 'mark-check', 'obj-lamp'],
};

function stickerCandidates(postType: string, odysseySlug?: string | null, theme?: string | null): string[] {
  const slug = (odysseySlug || '').toLowerCase();
  if (slug) {
    for (const [pattern, ids] of SLUG_STICKER_IDS) {
      if (pattern.test(slug)) return ids;
    }
  }
  return THEME_STICKER_IDS[(theme || '').toLowerCase()] ?? TYPE_STICKER_IDS[postType] ?? [];
}

/**
 * What a pack's card wears when the author placed nothing: one sticker from
 * the candidates at a size and tilt that vary with the seed, and a small
 * second mark on every third card. Two is the ceiling the author also has.
 */
export function autoStickers(
  postType: string,
  odysseySlug: string | null | undefined,
  theme: string | null | undefined,
  seed: number,
): CoverStickerPlacement[] {
  const list = stickerCandidates(postType, odysseySlug, theme);
  if (list.length === 0) return [];
  const s = Math.abs(seed | 0);
  const out: CoverStickerPlacement[] = [
    { id: list[s % list.length], sizeU: 2.9 + (s % 3) * 0.45, rot: ((s * 7) % 21) - 10, second: false },
  ];
  if (s % 3 === 0) {
    out.push({
      id: SECOND_MARK_IDS[(s * 5 + 1) % SECOND_MARK_IDS.length],
      sizeU: 1.7 + (s % 2) * 0.3,
      rot: ((s * 11) % 31) - 15,
      second: true,
    });
  }
  return out;
}

/**
 * Slots in the margins the text block never reaches. Which slots, which marks
 * and which colours come from the seed, so no two cards on a wall scatter
 * alike — this is what their 涂鸦马克 template does and a corner emoji never will.
 */
const DOODLE_SLOTS: [number, number][] = [
  [0.08, 0.07], [0.3, 0.05], [0.55, 0.06], [0.78, 0.09], [0.94, 0.3], [0.93, 0.52],
  [0.9, 0.74], [0.12, 0.93], [0.42, 0.95], [0.68, 0.94], [0.05, 0.5], [0.06, 0.74],
];

export function autoDoodles(template: CoverTemplate, palette: CoverPalette, seed: number): CoverDoodle[] {
  const spec = template.doodles;
  if (!spec) return [];
  const s = Math.abs(seed | 0);
  const [lo, hi] = spec.count;
  const n = lo + (s % (hi - lo + 1));
  const out: CoverDoodle[] = [];
  for (let i = 0; i < n; i += 1) {
    const [x, y] = DOODLE_SLOTS[(s * 3 + i * 5) % DOODLE_SLOTS.length];
    const colour = spec.colours[(s + i) % spec.colours.length];
    out.push({
      id: SECOND_MARK_IDS[(s + i * 2) % SECOND_MARK_IDS.length],
      x,
      y,
      colour: colour === 'ink' ? palette.ink : colour,
      sizeU: 1.0 + ((s + i * 7) % 5) * 0.2,
      rot: ((s * 13 + i * 29) % 61) - 30,
    });
  }
  return out;
}

export function coverMark(postType: string, odysseySlug?: string | null): string {
  const slug = (odysseySlug || '').toLowerCase();
  if (slug) {
    for (const [pattern, glyph] of SLUG_MARKS) {
      if (pattern.test(slug)) return glyph;
    }
  }
  return TYPE_MARKS[postType] ?? '“';
}

/**
 * How long the post takes to read, in whole minutes.
 *
 * Xiaohongshu prints this on the cover of a long note -- "全文6877字 · 阅读需14
 * 分钟" -- and it is the cheapest honest thing on that card: it tells the
 * reader what they are committing to before they commit. Our Odyssey guides
 * are exactly the length that needs it.
 *
 * Their own ratio is 6877/14 = 491 characters a minute, so 500 is theirs
 * rounded, and 200 words a minute is the ordinary figure for prose in a spaced
 * script. Which one applies is decided by the text rather than by the post's
 * language column: a German post quoting a Chinese sign is still German, and a
 * Chinese post is full of Latin place names.
 *
 * Returns 0 for anything short enough that the number would be noise. The
 * caller prints nothing at 0 rather than printing "1 min", which on a card
 * that already shows two lines of the post says nothing at all.
 */
export const READING_TIME_MIN_MINUTES = 3;

export function readingMinutes(body: string): number {
  const text = (body || '').trim();
  if (!text) return 0;
  const cjkChars = (text.match(/[぀-ヿ㐀-䶿一-鿿豈-﫿가-힯]/gu) || []).length;
  // The two counts are in different units, so the CJK is taken OUT before the
  // words are counted rather than subtracted from them afterwards. Subtracting
  // characters from words is what the first version did, and it charged a post
  // of 2400 Chinese characters the same whether or not 400 English words were
  // sitting next to them.
  const words = text
    .replace(/[぀-ヿ㐀-䶿一-鿿豈-﫿가-힯]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = cjkChars / 500 + words / 200;
  const rounded = Math.round(minutes);
  return rounded >= READING_TIME_MIN_MINUTES ? rounded : 0;
}

/** Han, kana and Hangul: a title with any of them is set from the pack's Chinese faces. */
const CJK_TEXT = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/;

/**
 * The plate a collage card wears: rotated by the post's seed through the cutouts
 * whose hue does not disappear into the chosen ground.
 */
export function pickCutout(seed: number, paletteIndex: number): CoverCutout | null {
  const n = COLLAGE_PAPERS.length;
  const avoid = COLLAGE_AVOID[((paletteIndex % n) + n) % n];
  const pool = COVER_CUTOUTS.filter((c) => c.hue !== avoid);
  if (pool.length === 0) return null;
  return pool[Math.abs(seed | 0) % pool.length];
}

export function coverPlan(
  post: {
    id: string;
    post_type: string;
    title: string;
    body: string;
    odyssey_slug?: string | null;
    theme?: string | null;
    /** The family the author picked, or null for the papery default (D-141). */
    cover_template?: string | null;
    /** Which colour inside that family. Ignored without a template. */
    cover_palette?: number | null;
    /** Set when the post's source changed after publishing (D-171). */
    info_update_kind?: string | null;
  },
  displayTitle: string,
  displayBody: string,
): CoverPlan {
  // Stable per post: the feed loops (feed_round), and a reader scrolling back
  // must meet the same object rather than a reshuffled one. It picks the
  // ground and now the stock too, so two guides in one screenful are no longer
  // the same card twice — which was the other half of "too uniform".
  const seed = post.id.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  // An author who chose is obeyed; everybody else gets what they got before.
  // The default is not 'notebook' with a swatch picked for them — it is the
  // existing pair of stocks, because those carry variety this file spent two
  // rounds earning and a default template would flatten it back out.
  const template = isCoverTemplateId(post.cover_template) ? post.cover_template : null;
  const palette = template
    ? templatePalette(template, post.cover_palette ?? 0)
    : defaultStock(seed);
  // The body keeps the words it was published with (D-171). Once the source
  // moved the time or the place, the sentence most worth lifting -- the one
  // with the date in it -- is the one most likely to be wrong, so the cover
  // shows the title alone.
  const keyLine = bodyMayBeStale(post)
    ? ''
    : pickKeyLine(displayBody || post.body, displayTitle || post.title);
  const em = keyLine ? estimateEm(keyLine) : 0;

  // Two constraints, not one. The sentence has to fit the block, and its
  // longest word has to fit a line — a token wider than one line is broken
  // mid-word by every renderer we target, with no hyphen, which reads as a
  // typo. German is the reason the second constraint exists.
  //
  // This was a clamp against the constant 9, which is the *last* rung's line
  // capacity applied to all four. The four lines hold 5.80 / 6.80 / 8.13 /
  // 9.26 em, so "Der Aufenthaltstitel gilt." — a short sentence, and a token
  // of about 8em — landed on the largest rung, whose line holds 5.80, and
  // broke mid-word while the clamp watched. Each rung is asked about its own
  // line now. Same mistake as the hand-picked boundaries above: one rung's
  // number standing in for a property of all of them.
  const longest = keyLine ? longestTokenEm(keyLine) : 0;

  // A family that sets 16% larger fits 16% less, so the SCALE IS APPLIED
  // BEFORE the rung is chosen, not after. Applying it afterwards is what the
  // first version did, and the dev gallery showed the result immediately:
  // every bold and night cover ended "...five statutory ..." because the rung
  // had been picked for type one size smaller than what was drawn.
  let scale = template ? COVER_TEMPLATES[template].scale : 1;
  // Narrower line, same type size: for the purpose of fitting, that is the
  // same thing as larger type on a full line.
  const measure = template ? COVER_TEMPLATES[template].measure ?? 1 : 1;
  const fits = (s: number) => {
    const fit = s / measure;
    return RUNGS.find((r) => em * fit <= r.capacityEm && longest * fit <= r.lineEm) ?? null;
  };

  let plain = fits(scale);
  if (plain === null && scale > 1) {
    // A long sentence in a family that sets 16% larger would run off the last
    // rung, and a card ending "...five statutory ..." is a worse outcome than
    // a card set at ordinary size. The family gives the extra size back and
    // keeps everything that actually identifies it — its stock, its ground,
    // its colour. Clipping stays reserved for a sentence no rung can hold.
    scale = 1;
    plain = fits(1);
  }
  if (plain === null && measure < 1) {
    // The mirror of the rule above. A layout that narrows its own line cannot
    // give width back — the furniture IS the family — but it can buy the width
    // back by setting smaller: at scale = measure the fit is exactly the
    // default's, and the type is the few per cent smaller that costs. Still
    // better than an ellipsis, which is what `rules` and `blocks` showed in
    // the gallery on a sentence the default sets whole.
    scale = measure;
    plain = fits(scale);
  }
  plain = plain ?? RUNGS[RUNGS.length - 1];
  const emFit = (em * scale) / measure;
  const longestFit = (longest * scale) / measure;

  // A sentence past the last rung's capacity is clipped at a word, which this
  // file calls the honest failure and it is. What is not honest is putting the
  // highlighter on the part that got cut: "…and your federal state, so there is"
  // ends mid-clause, and washing "so there is" points at the damage. The tail is
  // where the wash goes and the tail is exactly what clipping takes, so when the
  // line clips there is no phrase left worth marking.
  const clips = emFit > plain.capacityEm;

  // The rule is drawn under the phrase, not behind it, and that costs the
  // phrase a line of its own. A nested run inside a paragraph is the only
  // thing in RN that re-flows with the wrap, and the only mark it can carry is
  // a square band the full height of the line — which is the box this
  // replaced. A block that shrink-wraps its text can carry a rounded rule, but
  // a block starts on a new line.
  //
  // The phrase is cut to one line, and what is left of the sentence has to fit
  // the lines that remain. Where it does not, the rung below buys the line back
  // — the type is a shade smaller and the phrase keeps its mark. Asking the
  // rung the sentence already sits on and stopping there left the mark only on
  // short sentences, because a sentence that fills its rung has no spare line
  // by definition, and those are most of them.
  const pack = template && isCoverPack(template) ? COVER_TEMPLATES[template] : null;
  const highlightStyle: CoverHighlightStyle = pack?.highlightStyle ?? 'bar';

  let rung = plain;
  let highlight: CoverHighlight | null = null;
  // A block highlight is the TITLE on a block of colour (the candy pack); the
  // sentence under it is left unmarked, so no phrase is cut out of it.
  if (!clips && (!template || COVER_TEMPLATES[template].highlight) && highlightStyle !== 'block') {
    for (const r of RUNGS) {
      if (emFit > r.capacityEm || longestFit > r.lineEm) continue;
      // Nine tenths of the line, because estimateEm is an estimate: a wrapped
      // block absorbs the error in its wrap and a single line has nowhere to
      // put it but an ellipsis.
      const h = pickHighlight(keyLine, (r.lineEm * 0.9 * measure) / scale);
      if (!h || (estimateEm(h.before) * scale) / measure > r.lineEm * (r.maxLines - 1) * PACKING)
        continue;
      rung = r;
      highlight = h;
      break;
    }
  }
  // A family that fills the card with colour sets larger, so the colour reads
  // as the card's own rather than as a panel the words happen to sit on.
  const sizeRatio = rung.sizeRatio * scale;

  const sticker = coverSticker(post.post_type, post.odyssey_slug, post.theme);

  // A pack rotates its compositions by the seed the way the default does,
  // shifted so colour and composition stay independent.
  const packLayouts = pack?.layouts;
  const layout = packLayouts
    ? packLayouts[Math.floor(seed / 7) % packLayouts.length]
    : template
      ? COVER_TEMPLATES[template].layout
      : defaultLayout(seed);
  const stickerStyle: CoverStickerStyle = pack?.stickerStyle ?? 'emoji';
  // The title decides the face: a pack's hand-drawn face is used only when it
  // can draw every glyph of this title in this reader's language (D-148).
  const titleText = (displayTitle || post.title || '').trim();
  // A Chinese title takes the pack's Chinese faces and a Latin one its Latin
  // faces (D-166): a Chinese face carries Latin glyphs too, and setting an
  // English title in brush-script capitals is not what any pack meant.
  const face = pack ? pickFace(CJK_TEXT.test(titleText) ? pack.cjkFonts : pack.fonts, seed, titleText) : null;
  // The summary, and the label cut from it, in the pack's hand for its script
  // when that face can draw the whole sentence; otherwise the system face.
  const bodyFace = pack && keyLine ? (CJK_TEXT.test(keyLine) ? pack.cjkLabelFont : pack.labelFont) : undefined;
  const labelFace = bodyFace && faceCovers(bodyFace, keyLine) ? bodyFace : null;

  return {
    palette,
    keyLine,
    highlight,
    sticker,
    watermark: pack && pack.watermark === false ? null : coverMark(post.post_type, post.odyssey_slug),
    sizeRatio,
    leading: rung.leading,
    maxLines: rung.maxLines,
    ground: template ? COVER_TEMPLATES[template].ground : 'dotted',
    template,
    layout,
    isBlank: keyLine.length === 0,
    highlightStyle,
    stickerStyle,
    stickers:
      pack && !pack.decor?.includes('nametag') && !pack.decor?.includes('collage')
        ? autoStickers(post.post_type, post.odyssey_slug, post.theme, seed)
        : [],
    doodles: pack ? autoDoodles(pack, palette, seed) : [],
    face,
    labelFace,
    pack,
    cutout: pack?.decor?.includes('collage') ? pickCutout(seed, post.cover_palette ?? 0) : null,
    // Shifted off the colour and the cutout so the three vary independently.
    cutoutCorner: Math.floor(seed / 5) % 2 === 0 ? 'topRight' : 'bottomLeft',
  };
}
