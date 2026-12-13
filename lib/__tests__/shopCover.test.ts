import { textEm } from '../postCover';
import {
  archPlan,
  categoryLine,
  facesOf,
  fitText,
  magazinePlan,
  ownCategory,
  priceList,
  shopAddress,
  shopOf,
  SOFT_HYPHEN,
  type ShopSpec,
  type ShopWords,
} from '../shopCover';

const SHOP: ShopSpec = {
  merchant_user_id: 'm1',
  template: 'magazine',
  name: 'Bäckerei Morgenrot',
  kind: 'physical',
  category: 'bakery',
  category_other: null,
  category_label: null,
  street: 'Weserstraße 12',
  city: 'Berlin',
  website_host: null,
  opened_year: 2019,
  opened_month: 3,
};

const WORDS: ShopWords = {
  name: 'Bäckerei Morgenrot',
  category: 'Bakery',
  since: 'Open since 2019',
  address: 'Weserstraße 12, Berlin',
  items: [
    { name: 'Franzbrötchen', price: '€2.80', ask: false },
    { name: 'Sourdough loaf', price: '€6.50', ask: false },
    { name: 'Filter coffee', price: 'Ask in the shop', ask: true },
  ],
};

const ready = () => true;
const PLAYFAIR = 'PlayfairDisplay_800ExtraBold';

describe('shopOf', () => {
  it('reads a v1 shop and draws the magazine unless the backend chose the arch', () => {
    expect(shopOf({ cover_spec: { v: 1, shop: SHOP } })).toEqual({ shop: SHOP, template: 'magazine' });
    expect(shopOf({ cover_spec: { v: 1, shop: { ...SHOP, template: 'arch' } } })?.template).toBe('arch');
    expect(shopOf({ cover_spec: { v: 1, shop: { ...SHOP, template: 'flyer' } } })?.template).toBe('magazine');
  });

  it('leaves a spec from a newer app, a post without a shop and a blank name to the text cover', () => {
    expect(shopOf({ cover_spec: { v: 2, shop: SHOP } })).toBeNull();
    expect(shopOf({ cover_spec: { v: 1 } })).toBeNull();
    expect(shopOf({ cover_spec: null })).toBeNull();
    expect(shopOf({ cover_spec: { v: 1, shop: { ...SHOP, name: '  ' } } })).toBeNull();
  });
});

describe('the words around the name', () => {
  it('drops the category when the name already says it', () => {
    expect(categoryLine('Bäckerei Morgenrot', 'Bäckerei', 'de')).toBe('');
    expect(categoryLine(`Änderungs${SOFT_HYPHEN}schneiderei Ayşe`, 'Schneiderei', 'de')).toBe('');
    expect(categoryLine('广州玫瑰茶餐厅', '餐厅', 'zh')).toBe('');
    expect(categoryLine('Bäckerei Morgenrot', 'Bakery', 'en')).toBe('Bakery');
  });

  it("names a shop's own category in the reader's language first, then in English, then in its own word", () => {
    const own = { ...SHOP, category: 'other', category_other: 'Blumenladen', category_label: 'Florist' };
    expect(ownCategory(own, 'Fleuriste')).toBe('Fleuriste');
    expect(ownCategory(own, null)).toBe('Florist');
    expect(ownCategory({ ...own, category_label: null }, undefined)).toBe('Blumenladen');
  });

  it('gives a shop on the street its address and an online shop its website', () => {
    expect(shopAddress(SHOP)).toBe('Weserstraße 12, Berlin');
    expect(shopAddress({ ...SHOP, kind: 'online', street: null, city: null, website_host: 'kaya.shop' })).toBe(
      'kaya.shop',
    );
  });
});

describe('fitText', () => {
  it('breaks a long compound at its joint, with a hyphen, and nowhere else', () => {
    const fit = fitText(`Änderungs${SOFT_HYPHEN}schneiderei`, PLAYFAIR, { w: 40, max: 20, lines: 2, lh: 1 });
    expect(fit?.lines).toEqual(['Änderungs-', 'schneiderei']);
  });

  it('keeps whole words and every line inside the width', () => {
    for (const name of ['Weinbergsweg Kiosk', 'Café Kranzler am Kurfürstendamm', 'Second-Hand-Laden Mitte']) {
      const fit = fitText(name, PLAYFAIR, { w: 88, max: 13, lines: 2, lh: 0.98 });
      expect(fit?.lines.join(' ')).toBe(name);
      for (const line of fit?.lines ?? []) expect(textEm(line, PLAYFAIR) * (fit?.size ?? 0)).toBeLessThanOrEqual(88);
    }
  });

  it('may break Chinese between any two glyphs', () => {
    const fit = fitText('广州玫瑰茶餐厅', null, { w: 40, max: 30, lines: 2, lh: 1.12 });
    expect(fit?.lines).toHaveLength(2);
    expect(fit?.lines.join('')).toBe('广州玫瑰茶餐厅');
  });

  it('stays inside the height it is given', () => {
    const fit = fitText('Morgenrot', PLAYFAIR, { w: 88, max: 40, lines: 3, lh: 1, h: 12 });
    expect((fit?.size ?? 0) * (fit?.lines.length ?? 0)).toBeLessThanOrEqual(12);
  });
});

describe('priceList', () => {
  it('puts a price under its name only when the two do not fit on one line', () => {
    const short = priceList([{ name: 'Brezel', price: '€1.20', ask: false }], 1, 5, 88, ready);
    const long = priceList(
      [{ name: 'Hausgemachter Apfelstrudel mit Vanillesoße und Sahne', price: '€4.90', ask: false }],
      1,
      5,
      88,
      ready,
    );
    expect(short.wraps).toBe(false);
    expect(long.wraps).toBe(true);
    expect(long.height).toBeGreaterThan(short.height);
  });

  it('sets a price the shop did not give a size smaller than a real one', () => {
    const list = priceList(WORDS.items, 3, 5, 88, ready);
    expect(list.rows.map((row) => row.priceSize)).toEqual([5.75, 5.75, 4.5]);
  });

  it('writes a Chinese price in the Chinese hand', () => {
    expect(priceList([{ name: '菠萝包', price: '到店问价', ask: true }], 1, 5, 88, ready).rows[0].priceFace).toBe(
      'mashan',
    );
  });
});

describe('magazinePlan', () => {
  it('with a photo: two products under it, and the name the largest text on the card', () => {
    const plan = magazinePlan(WORDS, true, 0, ready);
    expect(plan.list.rows).toHaveLength(2);
    expect(plan.photoHeight).toBeGreaterThan(50);
    expect(plan.nameFace).toBe('playfair');
    expect(plan.name?.size).toBeLessThanOrEqual(13);
    for (const row of plan.list.rows) expect(plan.name?.size).toBeGreaterThan(row.priceSize);
    expect(plan.kicker).toBe('Bakery · Open since 2019');
  });

  it('without a photo: three products, and the name inside the space they leave', () => {
    const plan = magazinePlan(WORDS, false, 1, ready);
    expect(plan.photoHeight).toBeNull();
    expect(plan.list.rows).toHaveLength(3);
    expect(plan.panel).toBe('#4F5D49');
    const zone = plan.nameZone!;
    expect((plan.name?.lines.length ?? 0) * (plan.name?.size ?? 0) * plan.nameLead).toBeLessThanOrEqual(
      zone.bottom - zone.top + 1e-9,
    );
    expect(plan.name?.size).toBeLessThanOrEqual(19);
  });

  it('sets the products the same size with a photo or without', () => {
    expect(magazinePlan(WORDS, true, 0, ready).list.rows[0].nameSize).toBe(
      magazinePlan(WORDS, false, 0, ready).list.rows[0].nameSize,
    );
  });

  it('sets a Chinese name in the Chinese serif, untracked', () => {
    const plan = magazinePlan({ ...WORDS, name: '广州玫瑰茶餐厅' }, true, 0, ready);
    expect(plan.nameFace).toBe('serifsc');
    expect(plan.nameTrack).toBe(0);
    expect(plan.name?.size).toBeLessThanOrEqual(11.5);
  });

  it('wraps the palette number round the four panels', () => {
    expect(magazinePlan(WORDS, true, 5, ready).panel).toBe(magazinePlan(WORDS, true, 1, ready).panel);
    expect(magazinePlan(WORDS, true, -1, ready).panel).toBe('#7A5A2E');
  });

  it('asks for the faces it draws with, loaded or not', () => {
    const plan = magazinePlan({ ...WORDS, name: '广州玫瑰茶餐厅' }, true, 0, () => false);
    expect(facesOf(plan)).toEqual(expect.arrayContaining(['serifsc', 'kalam']));
  });
});

describe('archPlan', () => {
  it('spaces the category out in capitals, with address and year under the name', () => {
    const plan = archPlan(WORDS, 2, 'en', ready);
    expect(plan.category).toBe('BAKERY');
    expect(plan.archTop).toBe(17);
    expect(plan.meta).toEqual(['Weserstraße 12, Berlin', 'Open since 2019']);
    expect([plan.paper, plan.ink]).toEqual(['#DCE1D0', '#2F3A2A']);
    expect(plan.nameFace).toBe('caveat');
  });

  it('starts the arch higher when there is no category line', () => {
    const plan = archPlan({ ...WORDS, category: '' }, 0, 'en', ready);
    expect(plan.category).toBe('');
    expect(plan.archTop).toBe(9.5);
  });

  it('writes the name whole, without the magazine break', () => {
    const plan = archPlan({ ...WORDS, name: `Änderungs${SOFT_HYPHEN}schneiderei Ayşe` }, 0, 'de', ready);
    expect(plan.name?.lines.join(' ')).toBe('Änderungsschneiderei Ayşe');
  });

  it('writes at most three products inside an arch with no photo', () => {
    const items = [...WORDS.items, { name: 'Brezel', price: '€1.20', ask: false }];
    const roomy = { ...WORDS, name: 'Morgenrot', category: '', since: null, items };
    expect(archPlan(roomy, 0, 'en', ready).items).toHaveLength(3);
  });

  it('leaves out the products an arch with no photo has no room for', () => {
    const long = { name: 'Reißverschluss ersetzen, Hose kürzen und Saum nähen', price: '€18.00', ask: false };
    const plan = archPlan({ ...WORDS, name: `Änderungs${SOFT_HYPHEN}schneiderei Ayşe`, items: [long, long, long] }, 0, 'de', ready);
    expect(plan.items.length).toBeGreaterThan(0);
    expect(plan.items.length).toBeLessThan(3);
  });
});
