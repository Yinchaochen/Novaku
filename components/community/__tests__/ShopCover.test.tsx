import { act, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ShopCover } from '../ShopCover';
import type { ProductCard } from '../../../features/merchants/types';
import { SOFT_HYPHEN, type ShopSpec } from '../../../lib/shopCover';

jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return { Image: (props: object) => <View {...props} /> };
});
jest.mock('../../../hooks/useCoverFaceReady', () => ({ useCoverFacesReady: () => undefined }));
jest.mock('../../../context/LanguageContext', () => ({
  useLanguage: () => ({
    langCode: 'en',
    t: {
      merchant: {
        category_bakery: 'Bakery',
        category_other: 'Other',
        opened_since: 'Open since {date}',
        ask_in_shop: 'Ask in the shop',
      },
    },
  }),
}));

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

function product(id: string, over: Partial<ProductCard> = {}): ProductCard {
  return {
    id,
    merchant_user_id: 'm1',
    name: `Product ${id}`,
    price_gross_cents: 280,
    currency: 'EUR',
    cover_url: null,
    status: 'active',
    ...over,
  } as ProductCard;
}

const PRODUCTS = [
  product('a', { name: 'Franzbrötchen' }),
  product('b', { name: 'Sourdough loaf', price_gross_cents: 650, cover_url: 'https://media.example/b.jpg' }),
  product('c', { name: 'Filter coffee', price_gross_cents: null }),
];

const textOf = (node: { props: { children?: unknown } }) => String(node.props.children);

describe('ShopCover', () => {
  it('is 3:4 at any width', async () => {
    const view = await render(<ShopCover shop={SHOP} template="magazine" products={PRODUCTS} palette={0} width={240} />);
    expect(StyleSheet.flatten(view.getByTestId('shop.cover').props.style)).toMatchObject({ width: 240, height: 320 });
  });

  it('puts the first product photo on top of the magazine, with two products under the name', async () => {
    const view = await render(<ShopCover shop={SHOP} template="magazine" products={PRODUCTS} palette={0} width={240} />);
    expect(view.getByTestId('shop.photo').props.source).toBe('https://media.example/b.jpg');
    expect(view.getAllByTestId('shop.item')).toHaveLength(2);
    expect(view.getAllByTestId('shop.price').map(textOf)).toEqual(['€2.80', '€6.50']);
    expect(textOf(view.getByTestId('shop.kicker'))).toBe('Bakery · Open since 2019');
    expect(textOf(view.getByTestId('shop.address'))).toBe('Weserstraße 12, Berlin');
  });

  it('draws the cover without a photo when the photo does not load', async () => {
    const view = await render(<ShopCover shop={SHOP} template="magazine" products={PRODUCTS} palette={0} width={240} />);
    await act(async () => {
      view.getByTestId('shop.photo').props.onError();
    });
    expect(view.queryByTestId('shop.photo')).toBeNull();
    expect(view.getAllByTestId('shop.item')).toHaveLength(3);
    expect(view.getAllByTestId('shop.price').map(textOf)).toEqual(['€2.80', '€6.50', 'Ask in the shop']);
  });

  it('never prints the soft hyphen that marks where a name may break', async () => {
    const shop = { ...SHOP, name: `Änderungs${SOFT_HYPHEN}schneiderei Ayşe` };
    const view = await render(<ShopCover shop={shop} template="magazine" products={[]} palette={0} width={240} />);
    const lines = view.getByTestId('shop.name').props.children as { props: { children: string } }[];
    for (const line of lines) expect(line.props.children).not.toContain(SOFT_HYPHEN);
    expect(lines.map((line) => line.props.children.replace(/-$/, '')).join('')).toMatch(/^Änderungsschneiderei ?Ayşe$/);
  });

  it('spaces the category out over the arch, with the address and the year under the name', async () => {
    const view = await render(<ShopCover shop={SHOP} template="arch" products={PRODUCTS} palette={1} width={240} />);
    expect(textOf(view.getByTestId('shop.kicker'))).toBe('BAKERY');
    expect(view.getAllByTestId('shop.meta').map(textOf)).toEqual(['Weserstraße 12, Berlin', 'Open since 2019']);
    expect(view.getByTestId('shop.photo')).toBeTruthy();
  });

  it('writes the products inside an arch that has no photo', async () => {
    const view = await render(
      <ShopCover shop={SHOP} template="arch" products={[PRODUCTS[0], PRODUCTS[2]]} palette={1} width={240} />,
    );
    expect(view.queryByTestId('shop.photo')).toBeNull();
    expect(view.getAllByTestId('shop.price').map(textOf)).toEqual(['€2.80', 'Ask in the shop']);
  });

  it("names a shop's own category in the reader's language", async () => {
    const shop = { ...SHOP, category: 'other', category_other: 'Blumenladen', category_label: 'Florist' };
    const view = await render(
      <ShopCover shop={shop} template="magazine" products={[]} translatedWord="Fleuriste" palette={0} width={240} />,
    );
    expect(textOf(view.getByTestId('shop.kicker'))).toBe('Fleuriste · Open since 2019');
  });

  it('gives an online shop its website instead of an address', async () => {
    const shop = { ...SHOP, kind: 'online', street: null, city: null, website_host: 'kaya.shop', opened_year: null };
    const view = await render(<ShopCover shop={shop} template="magazine" products={[]} palette={0} width={240} />);
    expect(textOf(view.getByTestId('shop.address'))).toBe('kaya.shop');
    expect(textOf(view.getByTestId('shop.kicker'))).toBe('Bakery');
  });
});
