import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useLanguage } from '../../context/LanguageContext';
import type { MerchantCategory, ProductCard } from '../../features/merchants/types';
import { useCoverFacesReady } from '../../hooks/useCoverFaceReady';
import { COVER_FACES, coverFaceLoaded, type CoverFace } from '../../lib/coverFonts';
import { resolveMediaUrl } from '../../lib/media';
import { formatOpenedYear, formatPrice } from '../../lib/merchantFormat';
import {
  ARCH,
  archPlan,
  categoryLine,
  CREAM,
  facesOf,
  HAND,
  MAGAZINE,
  magazinePlan,
  ownCategory,
  PRICE_GAP,
  ROW_PADDING,
  SHOP_ASPECT,
  shopAddress,
  type ArchPlan,
  type MagazinePlan,
  type PriceList,
  type ShopSpec,
  type ShopTemplate,
  type ShopWords,
  type TextFit,
} from '../../lib/shopCover';

/**
 * A line is set in a box this many times its size and centred on its slot, so
 * a lead under 1 overlaps the lines the way CSS does instead of cutting the
 * tops off the letters (Android shortens a line from the top).
 */
const LINE_BOX = 1.7;

function familyOf(face: CoverFace | null): string | undefined {
  return face && coverFaceLoaded(face) ? COVER_FACES[face].family : undefined;
}

/**
 * The cover of a Postervia Shops announcement (D-202, lib/shopCover.ts): the
 * magazine cover or the arch, as the backend chose for the post, in the
 * reader's language. Products and their photos come from the post's product
 * cards, so a price the shop changes changes here too.
 */
export function ShopCover({
  shop,
  template,
  products,
  translatedWord,
  palette,
  width,
}: {
  shop: ShopSpec;
  template: ShopTemplate;
  products: ProductCard[];
  /** A shop's own category, in the reader's language (the post's cover word). */
  translatedWord?: string | null;
  palette: number;
  width: number;
}) {
  const { t, langCode } = useLanguage();
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);

  const words = useMemo<ShopWords>(() => {
    const category =
      shop.category === 'other'
        ? ownCategory(shop, translatedWord)
        : (t.merchant[`category_${shop.category as MerchantCategory}`] ?? '');
    return {
      name: shop.name,
      category: categoryLine(shop.name, category, langCode),
      since: shop.opened_year
        ? t.merchant.opened_since.replace('{date}', formatOpenedYear(shop.opened_year, langCode))
        : null,
      address: shopAddress(shop),
      items: products.map((product) => ({
        name: product.name,
        price:
          product.price_gross_cents === null
            ? t.merchant.ask_in_shop
            : formatPrice(product.price_gross_cents, product.currency, langCode),
        ask: product.price_gross_cents === null,
      })),
    };
  }, [shop, translatedWord, products, t, langCode]);

  const photo = products.map((product) => resolveMediaUrl(product.cover_url)).find((url) => url) ?? null;
  const shownPhoto = photo && photo !== failedPhoto ? photo : null;
  const plan =
    template === 'arch'
      ? archPlan(words, palette, langCode, coverFaceLoaded)
      : magazinePlan(words, shownPhoto !== null, palette, coverFaceLoaded);
  useCoverFacesReady(facesOf(plan));

  const u = width / 100;
  const frame = { width, height: width / SHOP_ASPECT, overflow: 'hidden' as const };
  if ('list' in plan) {
    return (
      <View testID="shop.cover" accessibilityLabel={words.name} style={[frame, { backgroundColor: plan.panel }]}>
        <Magazine plan={plan} photo={shownPhoto} onPhotoError={setFailedPhoto} u={u} />
      </View>
    );
  }
  return (
    <View testID="shop.cover" style={[frame, { backgroundColor: plan.paper }]}>
      <Arch plan={plan} photo={shownPhoto} onPhotoError={setFailedPhoto} u={u} />
    </View>
  );
}

function Magazine({
  plan,
  photo,
  onPhotoError,
  u,
}: {
  plan: MagazinePlan;
  photo: string | null;
  onPhotoError: (url: string) => void;
  u: number;
}) {
  const name = plan.name ? (
    <SetLines
      fit={plan.name}
      face={plan.nameFace}
      weight="800"
      lead={plan.nameLead}
      track={plan.nameTrack}
      color={CREAM}
      align="left"
      u={u}
    />
  ) : null;
  const kicker = plan.kicker ? (
    <Text
      testID="shop.kicker"
      allowFontScaling={false}
      style={{ fontSize: MAGAZINE.kicker * u, lineHeight: MAGAZINE.kicker * 1.3 * u, fontWeight: '600', color: CREAM, opacity: 0.9 }}
    >
      {plan.kicker}
    </Text>
  ) : null;
  const address = plan.address ? (
    <Text
      testID="shop.address"
      allowFontScaling={false}
      style={{ fontSize: MAGAZINE.address * u, lineHeight: MAGAZINE.address * 1.3 * u, color: CREAM, opacity: 0.85 }}
    >
      {plan.address}
    </Text>
  ) : null;
  const pad = { paddingHorizontal: MAGAZINE.x * u };

  if (photo && plan.photoHeight !== null) {
    // The photo takes whatever the panel leaves, so an estimate that is a little
    // off moves the edge between them and never pushes words off the card.
    return (
      <>
        <View style={{ flex: 1, minHeight: 0 }}>
          <Image
            testID="shop.photo"
            source={photo}
            recyclingKey={photo}
            contentFit="cover"
            onError={() => onPhotoError(photo)}
            style={StyleSheet.absoluteFill}
          />
        </View>
        <View style={[pad, { paddingTop: 5 * u, paddingBottom: 4.8 * u }]}>
          {name}
          {kicker ? <View style={{ marginTop: 1.4 * u }}>{kicker}</View> : null}
          {plan.list.rows.length ? (
            <View style={{ marginTop: 2.4 * u }}>
              <PriceRows list={plan.list} u={u} />
            </View>
          ) : null}
          {address ? <View style={{ marginTop: 1.8 * u }}>{address}</View> : null}
        </View>
      </>
    );
  }
  return (
    <View style={[pad, { flex: 1, paddingTop: 7 * u, paddingBottom: 5.5 * u }]}>
      {kicker}
      <View style={{ flex: 1, minHeight: 0, justifyContent: 'center', marginTop: kicker ? 2 * u : 0, marginBottom: 3 * u }}>
        {name}
      </View>
      <PriceRows list={plan.list} u={u} />
      {address ? <View style={{ marginTop: 2.2 * u }}>{address}</View> : null}
    </View>
  );
}

function PriceRows({ list, u }: { list: PriceList; u: number }) {
  return (
    <View>
      {list.rows.map((row, index) => {
        const family = familyOf(row.priceFace);
        return (
          <View
            key={`${index}-${row.name}`}
            testID="shop.item"
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'baseline',
              columnGap: PRICE_GAP * u,
              paddingVertical: ROW_PADDING * u,
            }}
          >
            <Text
              allowFontScaling={false}
              style={{
                flexShrink: 1,
                fontSize: row.nameSize * u,
                lineHeight: row.nameSize * 1.25 * u,
                fontWeight: '600',
                color: CREAM,
              }}
            >
              {row.name}
            </Text>
            <Text
              testID="shop.price"
              allowFontScaling={false}
              numberOfLines={1}
              style={{
                marginLeft: 'auto',
                fontSize: row.priceSize * u,
                lineHeight: row.priceSize * 1.25 * u,
                fontFamily: family,
                fontWeight: family ? 'normal' : '700',
                color: HAND,
              }}
            >
              {row.price}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function Arch({
  plan,
  photo,
  onPhotoError,
  u,
}: {
  plan: ArchPlan;
  photo: string | null;
  onPhotoError: (url: string) => void;
  u: number;
}) {
  const half = (ARCH.width / 2) * u;
  const ring = ARCH.ring * u;
  return (
    <View style={{ flex: 1, paddingTop: plan.archTop * u, paddingBottom: 5.5 * u }}>
      {plan.category ? (
        <Text
          testID="shop.kicker"
          allowFontScaling={false}
          numberOfLines={1}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 7.6 * u,
            textAlign: 'center',
            fontSize: ARCH.kicker * u,
            lineHeight: ARCH.kicker * 1.2 * u,
            fontWeight: '700',
            letterSpacing: 0.16 * ARCH.kicker * u,
            // Letter-spacing trails the last letter too; this puts the word back in the middle.
            paddingLeft: 0.16 * ARCH.kicker * u,
            color: plan.ink,
          }}
        >
          {plan.category}
        </Text>
      ) : null}
      <View style={{ flex: 1, minHeight: 0, marginHorizontal: ((100 - ARCH.width) / 2) * u, marginBottom: 3.6 * u }}>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: -ring,
            right: -ring,
            top: -ring,
            bottom: -ring,
            borderWidth: 0.35 * u,
            borderColor: plan.ink,
            opacity: 0.45,
            borderTopLeftRadius: half + ring,
            borderTopRightRadius: half + ring,
            borderBottomLeftRadius: 1.6 * u,
            borderBottomRightRadius: 1.6 * u,
          }}
        />
        <View
          style={{
            flex: 1,
            overflow: 'hidden',
            borderTopLeftRadius: half,
            borderTopRightRadius: half,
            borderBottomLeftRadius: u,
            borderBottomRightRadius: u,
            backgroundColor: photo ? undefined : plan.wash,
          }}
        >
          {photo ? (
            <Image
              testID="shop.photo"
              source={photo}
              recyclingKey={photo}
              contentFit="cover"
              onError={() => onPhotoError(photo)}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View
              style={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
                rowGap: ARCH.itemGap * u,
                paddingTop: ARCH.itemsTop * u,
                paddingBottom: ARCH.itemsBottom * u,
                paddingHorizontal: ((ARCH.width - ARCH.itemsWidth) / 2) * u,
              }}
            >
              {plan.items.map((item, index) => {
                const nameFamily = familyOf(item.nameFace);
                const priceFamily = familyOf(item.priceFace);
                return (
                  <View key={`${index}-${item.name}`} testID="shop.item">
                    <Text
                      allowFontScaling={false}
                      style={{
                        textAlign: 'center',
                        fontSize: ARCH.item * u,
                        lineHeight: ARCH.item * ARCH.itemLead * u,
                        fontFamily: nameFamily,
                        fontWeight: nameFamily ? 'normal' : '600',
                        color: plan.ink,
                      }}
                    >
                      {item.name}
                    </Text>
                    <Text
                      testID="shop.price"
                      allowFontScaling={false}
                      style={{
                        textAlign: 'center',
                        fontSize: ARCH.itemPrice * u,
                        lineHeight: ARCH.itemPrice * ARCH.itemPriceLead * u,
                        fontFamily: priceFamily,
                        fontWeight: priceFamily ? 'normal' : '600',
                        color: plan.ink,
                        opacity: 0.8,
                      }}
                    >
                      {item.price}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </View>
      {plan.name ? (
        <View style={{ paddingHorizontal: 7 * u }}>
          <SetLines
            fit={plan.name}
            face={plan.nameFace}
            weight="700"
            lead={plan.nameLead}
            track={0}
            color={plan.ink}
            align="center"
            u={u}
          />
        </View>
      ) : null}
      {plan.meta.length ? (
        <View style={{ marginTop: 1.4 * u, paddingHorizontal: 6 * u }}>
          {plan.meta.map((line) => (
            <Text
              key={line}
              testID="shop.meta"
              allowFontScaling={false}
              style={{
                textAlign: 'center',
                fontSize: ARCH.meta * u,
                lineHeight: ARCH.meta * ARCH.metaLead * u,
                fontWeight: '500',
                color: plan.ink,
                opacity: 0.82,
              }}
            >
              {line}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function SetLines({
  fit,
  face,
  weight,
  lead,
  track,
  color,
  align,
  u,
}: {
  fit: TextFit;
  face: CoverFace | null;
  weight: '700' | '800';
  lead: number;
  track: number;
  color: string;
  align: 'left' | 'center';
  u: number;
}) {
  const family = familyOf(face);
  const size = fit.size * u;
  return (
    <View testID="shop.name" style={{ height: fit.lines.length * lead * size }}>
      {fit.lines.map((line, index) => (
        <Text
          key={`${index}-${line}`}
          allowFontScaling={false}
          numberOfLines={1}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: (index * lead + (lead - LINE_BOX) / 2) * size,
            height: LINE_BOX * size,
            lineHeight: LINE_BOX * size,
            fontSize: size,
            fontFamily: family,
            fontWeight: family ? 'normal' : weight,
            letterSpacing: track * size,
            color,
            textAlign: align,
            includeFontPadding: false,
          }}
        >
          {line}
        </Text>
      ))}
    </View>
  );
}
