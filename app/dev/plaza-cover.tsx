import { useLocalSearchParams } from 'expo-router';
import type { ComponentProps } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';

import { Screen } from '../../components/Screen';
import { SectionLabel } from '../../components/SectionLabel';
import { PostCover } from '../../components/community/PostCover';
import { PosterCover } from '../../components/community/PosterCover';
import { ShopCover } from '../../components/community/ShopCover';
import { CommunityPostCard } from '../../features/community/CommunityPostCard';
import type { CommunityPost } from '../../features/community/useCommunity';
import { COVER_PACK_IDS, COVER_TEMPLATE_IDS, COVER_TEMPLATES } from '../../lib/postCover';
import type { PosterSpec } from '../../lib/posterCover';
import { SOFT_HYPHEN, type ShopSpec, type ShopTemplate } from '../../lib/shopCover';
import type { ProductCard } from '../../features/merchants/types';
import { paginateBody } from '../../lib/coverPages';
import { PostCoverPage } from '../../components/community/PostCoverPage';
import { colors } from '../../theme/tokens';

/**
 * Every text cover, at the width it actually gets.
 *
 * The cover is generated from whatever sentence a post happens to contain, in
 * whatever language the reader happens to be reading, at whatever length the
 * author happened to write — so the only way to know it works is to put the
 * hard cases side by side. The rows below are the ones that broke something
 * during the build: an English guide whose first sentence was its own title, a
 * German sentence with an unbreakable compound, Chinese with no spaces to wrap
 * at, a body with nothing liftable in it at all.
 *
 * Widths: 148 (a 320dp phone) and 184.5 (a 393dp one). If a line is not
 * readable at 148 it is not readable.
 */

const WIDTHS = [148, 184.5];

function makePost(over: Partial<CommunityPost> & { id: string }): CommunityPost {
  return {
    post_type: 'guide',
    title: '',
    body: '',
    translated_title: null,
    translated_body: null,
    media_items: [],
    action_candidates: [],
    author: { id: 'a', display_name: 'Magdalena', account_kind: 'official' },
    ...over,
  } as unknown as CommunityPost;
}

const CASES: { label: string; post: CommunityPost }[] = [
  {
    label: 'Guide — the first sentence is the title again, so it takes the second',
    post: makePost({
      id: 'c1',
      post_type: 'guide',
      title: 'Getting from BER into the city',
      body:
        'To get from BER into the city smoothly, use the quickest routes available: FEX, S9, S45.\n\n' +
        'For the city trip, remember that an ABC ticket is needed.',
    }),
  },
  {
    label: 'Question — short sentence, largest rung',
    post: makePost({
      id: 'c2',
      post_type: 'question',
      title: 'Where do I register my address?',
      body: 'Has anyone booked one recently?\n\nMy Termin is three weeks out and the deadline is sooner.',
    }),
  },
  {
    label: 'Warning — a sentence carrying a figure, which the scorer prefers',
    post: makePost({
      id: 'c3',
      post_type: 'warning',
      title: 'Ticket inspectors on the M10',
      body: 'The fine is 60 EUR and they check at Warschauer most evenings.',
    }),
  },
  {
    label: 'Recommendation — long sentence, smallest rung',
    post: makePost({
      id: 'c4',
      post_type: 'recommendation',
      title: 'A quiet afternoon by the water',
      body:
        'Step outside your usual routine and choose one part of the city you would not ' +
        'normally visit on purpose, then let the neighbourhood shape the whole afternoon.',
    }),
  },
  {
    label: 'German — unbreakable compound sets the size on its own',
    post: makePost({
      id: 'c5',
      post_type: 'experience',
      title: 'Anerkennung im Handwerk',
      body:
        'Die Anerkennung ausländischer Berufsqualifikationen dauert oft mehrere Monate.\n\n' +
        'Source: make-it-in-germany.com',
    }),
  },
  {
    label: 'Chinese — no spaces to wrap at, and the server could not draw this at all',
    post: makePost({
      id: 'c6',
      post_type: 'guide',
      title: '从机场进城',
      body: '进城最快的是机场快线。记得买一张 ABC 区的票，否则会被罚款。',
    }),
  },
  {
    label: 'Nothing liftable — header and paper, no invented sentence',
    post: makePost({ id: 'c7', post_type: 'guide', title: 'Kurz', body: 'Ja.' }),
  },
  {
    // The post lisum was looking at when they asked for this. Its slug is what
    // chooses the stamp, so the same card carries 📜 in all 106 locales.
    label: 'Make It — a real desk post: wash on the payoff, stamp from the slug',
    post: makePost({
      id: 'c8',
      post_type: 'guide',
      odyssey_slug: 'de_recognition_of_qualifications',
      title: 'Whether your qualification counts here',
      body:
        'Germany splits professions into regulated and non-regulated, and the difference '
        + 'decides whether you may start work at all.\n\n'
        + 'Which authority decides depends on your profession and your federal state, so '
        + 'there is no single office to write to.',
    }),
  },
  {
    label: 'Make It — final clause after a comma is what gets the wash',
    post: makePost({
      id: 'c9',
      post_type: 'guide',
      odyssey_slug: 'de_opportunity_card',
      title: 'Coming to look, before you have an offer',
      body:
        'Most work visas want a signed contract first, the opportunity card is the one '
        + 'that does not.\n\nIt exists so you can come and look.',
    }),
  },
  {
    label: 'Make It — money slug, and a sentence with no comma to fall back on',
    post: makePost({
      id: 'c10',
      post_type: 'guide',
      odyssey_slug: 'de_salary_and_deductions',
      title: 'Why your first payslip is smaller than you expected',
      body:
        'The number in the contract is gross.\n\nBetween it and your bank account sit '
        + 'income tax and five statutory insurances with your employer paying a share.',
    }),
  },
];

/**
 * Xiaohongshu's own stocks, sampled off the covers lisum sent, against ours.
 *
 * The question this row exists to answer is whether they can simply be copied.
 * They measure ΔE 3.3–4.6 from our page — D-088 measured the same failure at
 * "14 units" and called the card invisible — but that was a FLAT panel, and the
 * cover now carries a watermark and a dot field. So: render them on the real
 * page and look, rather than settle it from the old number.
 */
const THEIRS = [
  { label: 'cream + blue cloud', paper: '#F7F3E6', dot: '#E6E0CC', secondary: '#7A6B58',
    ink: '#3A2E24', accent: '#8A7A5A', wash: '#BEE0F5' },
  { label: 'ivory + yellow marker', paper: '#F5F1E8', dot: '#E3DDCE', secondary: '#736E64',
    ink: '#3C3A36', accent: '#8A8272', wash: '#FCEEA0' },
  { label: 'pale yellow', paper: '#FBF8D8', dot: '#EAE6BE', secondary: '#6F6B4A',
    ink: '#332F1C', accent: '#8A8450', wash: '#C9D9F2' },
  { label: 'pale green', paper: '#EAF3E4', dot: '#D6E2CE', secondary: '#5F6B58',
    ink: '#2C3328', accent: '#6E7F64', wash: '#F7D2B0' },
];

const COMPARE = makePost({
  id: 'cmp',
  post_type: 'guide',
  odyssey_slug: 'de_salary_and_deductions',
  title: 'Why your first payslip is smaller than you expected',
  body: 'The number in the contract is gross.\n\nBetween it and your bank account sit income tax and five statutory insurances.',
});

function TheirColoursRow() {
  return (
    <View>
      <SectionLabel>Theirs, on our page — can we copy the colours directly?</SectionLabel>
      <ScrollView horizontal contentContainerStyle={{ gap: 10, paddingHorizontal: 10 }}>
        <View>
          <View style={{ width: 184.5, borderRadius: 12, overflow: 'hidden' }}>
            <PostCover post={COMPARE} width={184.5} />
          </View>
          <Text style={{ fontSize: 10, color: colors.textMuted, paddingTop: 4, width: 184.5 }}>
            ours (cool stock)
          </Text>
        </View>
        {THEIRS.map((stock) => (
          <View key={stock.label}>
            <View style={{ width: 184.5, borderRadius: 12, overflow: 'hidden' }}>
              <PostCover post={COMPARE} width={184.5} paletteOverride={stock} />
            </View>
            <Text style={{ fontSize: 10, color: colors.textMuted, paddingTop: 4, width: 184.5 }}>
              {stock.label}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function FamilyRows() {
  return (
    <View>
      <SectionLabel>
        The families an author may choose (D-141) — every colour in each
      </SectionLabel>
      {COVER_TEMPLATE_IDS.map((id) => (
        <View key={id} style={{ paddingBottom: 6 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, paddingHorizontal: 10, paddingBottom: 4 }}>
            {id}
          </Text>
          <ScrollView horizontal contentContainerStyle={{ gap: 10, paddingHorizontal: 10 }}>
            {COVER_TEMPLATES[id].swatches.map((swatch, index) => (
              <View key={swatch}>
                <View style={{ width: 184.5, borderRadius: 12, overflow: 'hidden' }}>
                  <PostCover
                    post={{ ...COMPARE, cover_template: id, cover_palette: index } as typeof COMPARE}
                    width={184.5}
                  />
                </View>
                <Text style={{ fontSize: 10, color: colors.textMuted, paddingTop: 4, width: 184.5 }}>
                  {swatch}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      ))}
    </View>
  );
}

/**
 * The packs (D-164) on the posts the editorial accounts actually publish:
 * an English guide with a bureaucracy theme (stamp, envelope), a German event
 * (compound words, a time), a Chinese experience (faces, no spaces), and a
 * startup question — each pack in its own composition and sticker render, at
 * the two widths. The phone wall is the 184.5 column.
 */
const PACK_POSTS = [
  makePost({
    id: 'pk-en-guide-1',
    post_type: 'guide',
    theme: 'bureaucracy',
    title: 'Registering your address in Berlin',
    body:
      'Bring your passport and the rental contract.\n\n' +
      'The office opens at eight, and the queue is shortest then, so go early and bring something to read.',
  } as Partial<CommunityPost> & { id: string }),
  makePost({
    id: 'pk-de-event-7',
    post_type: 'recommendation',
    theme: 'culture',
    title: 'Architekturführung im Mies van der Rohe Haus',
    body:
      'Eine Führung durch das letzte Wohnhaus, das Mies in Deutschland gebaut hat.\n\n' +
      'Beginn um 15:00 Uhr am Oberseestraße 60, die Teilnahme kostet 6 Euro.',
  } as Partial<CommunityPost> & { id: string }),
  makePost({
    id: 'pk-zh-exp-3',
    post_type: 'experience',
    theme: 'social',
    title: '我在柏林参加的第一次语言交换',
    body: '一开始很紧张，但大家都很友好。\n\n两个小时后我已经敢用德语点咖啡了，下周还会再去。',
  } as Partial<CommunityPost> & { id: string }),
  makePost({
    id: 'pk-en-startup-5',
    post_type: 'question',
    theme: 'startup',
    title: 'Which Berlin founder meetups are worth a first visit?',
    body:
      'I have been here three weeks and have not met another founder yet.\n\n' +
      'Thursday gatherings seem to be the usual answer, but I would rather hear which one people actually return to.',
  } as Partial<CommunityPost> & { id: string }),
];

function PackRows() {
  return (
    <View>
      <SectionLabel>The feed card itself, at a phone column and at a browser column</SectionLabel>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start', marginBottom: 24 }}>
        <View style={{ width: 184 }} testID="dev.feedcard.phone">
          <CommunityPostCard post={PACK_POSTS[0]} onPress={() => {}} columnWidth={184} />
        </View>
        <View style={{ width: 490 }} testID="dev.feedcard.browser">
          <CommunityPostCard post={PACK_POSTS[0]} onPress={() => {}} columnWidth={490} />
        </View>
      </View>

      <SectionLabel>The packs (D-164) — one look per editorial account, on real post shapes</SectionLabel>
      {COVER_PACK_IDS.map((id) => (
        <View key={id} style={{ paddingBottom: 6 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, paddingHorizontal: 10, paddingBottom: 4 }}>
            {id}
          </Text>
          <ScrollView horizontal contentContainerStyle={{ gap: 10, paddingHorizontal: 10 }}>
            {PACK_POSTS.map((post, index) => (
              <View key={post.id} style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
                {WIDTHS.map((width) => (
                  <View key={width} style={{ width, borderRadius: 12, overflow: 'hidden' }}>
                    <PostCover
                      post={{ ...post, cover_template: id, cover_palette: index } as CommunityPost}
                      width={width}
                    />
                  </View>
                ))}
              </View>
            ))}
          </ScrollView>
        </View>
      ))}
    </View>
  );
}

const LONG = makePost({
  id: 'pages',
  post_type: 'guide',
  odyssey_slug: 'de_residence_permit',
  title: 'What you need before you can apply to a German university',
  body: [
    'Two requirements decide whether you can apply at all.',
    'The first is your school-leaving certificate. It has to count in Germany as a higher education entrance qualification. If it does not, you can attend a Studienkolleg for a year and take the assessment examination at the end of it.',
    'The second is the language. Most degrees taught in German ask for DSH-2 or TestDaF 4, and most taught in English ask for IELTS or TOEFL. A degree taught in English does not exempt you from needing German for everything outside the lecture hall.',
    'Apply through uni-assist where the university asks for it, and directly where it does not. The deadlines are 15 July for the winter semester and 15 January for the summer one, and they are deadlines for documents arriving, not for you posting them.',
    'Source: Make it in Germany',
  ].join('\n\n'),
});

/** The stack a text post becomes (D-142) — cover, then the body poured. */
function PagesRow() {
  const pages = paginateBody(LONG.body, LONG.cover_template);
  return (
    <View>
      <SectionLabel>
        {`The stack (D-142) — cover + ${pages.length} body pages, credit block left out`}
      </SectionLabel>
      <ScrollView horizontal contentContainerStyle={{ gap: 10, paddingHorizontal: 10 }}>
        <View style={{ width: 240, borderRadius: 12, overflow: 'hidden' }}>
          <PostCover post={LONG} width={240} />
        </View>
        {pages.map((page, index) => (
          <View key={index} style={{ width: 240, borderRadius: 12, overflow: 'hidden' }}>
            <PostCoverPage
              post={LONG}
              page={page}
              width={240}
              pageNumber={index + 2}
              pageCount={pages.length + 1}
            />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/**
 * Every pack on every sample post, and every family on the payslip, two to a
 * row at the phone's own column width, the way the feed lays them out. The
 * rows above scroll sideways, and a screenshot run that only scrolls down
 * never sees past their first sample: the native check
 * (.github/workflows/cover-screenshots-android.yml) opens this with ?wall=1.
 */
function PhoneWall() {
  const { width: windowWidth } = useWindowDimensions();
  // feedGrid on a phone: 6dp at each edge, two columns, 3dp of gutter in each cell.
  const column = Math.floor((windowWidth - 12) / 2);
  const cover = column - 6;
  const cells = [
    ...COVER_PACK_IDS.flatMap((id) =>
      PACK_POSTS.map((post, index) => ({ id, post: { ...post, cover_template: id, cover_palette: index } as CommunityPost })),
    ),
    ...COVER_TEMPLATE_IDS.filter((id) => !(COVER_PACK_IDS as readonly string[]).includes(id)).map((id) => ({
      id,
      post: { ...COMPARE, cover_template: id, cover_palette: 0 } as CommunityPost,
    })),
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 6 }}>
      {cells.map(({ id, post }) => (
        <View key={`${id}-${post.id}`} style={{ width: column, paddingHorizontal: 3, paddingBottom: 8 }}>
          <View style={{ width: cover, borderRadius: 12, overflow: 'hidden' }}>
            <PostCover post={post} width={cover} />
          </View>
          <Text style={{ fontSize: 10, color: colors.textMuted, paddingTop: 2 }}>
            {id} · {post.id}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * The poster cover (plan/plaza-cover-asset-library.md §12): the layers of the
 * samples in outputs/growth-plan/visual-samples, with the word and the title
 * drawn for each reader. The zh strings are the samples'; the others stand in
 * for what the translation pipeline will return.
 */
const POSTER_LOCALES = ['zh', 'en', 'de', 'ar', 'th'] as const;
type PosterLocale = (typeof POSTER_LOCALES)[number];

const POSTER_SAMPLES: {
  id: string;
  spec: PosterSpec;
  words: Record<PosterLocale, string>;
  titles: Record<PosterLocale, string>;
}[] = [
  {
    id: 't26 · first friend',
    spec: {
      ...require('../../assets/poster-layers/t26/spec.json'),
      base: require('../../assets/poster-layers/t26/base.jpg'),
      subject: require('../../assets/poster-layers/t26/subject.webp'),
    },
    words: { zh: '慢慢来', en: 'slow', de: 'langsam', ar: 'على مهلك', th: 'ค่อยๆ' },
    titles: {
      zh: '来德国后，第一个朋友花了多久',
      en: 'How long the first friend took after moving to Germany',
      de: 'Wie lange es bis zum ersten Freund in Deutschland dauerte',
      ar: 'كم من الوقت استغرق أول صديق بعد الانتقال إلى ألمانيا',
      th: 'ย้ายมาเยอรมนีแล้ว กว่าจะมีเพื่อนคนแรกใช้เวลานานแค่ไหน',
    },
  },
  {
    id: 't02 · residence permit',
    spec: {
      ...require('../../assets/poster-layers/t02/spec.json'),
      base: require('../../assets/poster-layers/t02/base.jpg'),
      subject: require('../../assets/poster-layers/t02/subject.webp'),
    },
    words: { zh: '别干等', en: "don't wait", de: 'nicht warten', ar: 'لا تنتظر', th: 'อย่ารอ' },
    titles: {
      zh: '居留快到期约不上？先把申请交了',
      en: 'Permit running out and no appointment? File the application first',
      de: 'Aufenthaltstitel läuft ab, kein Termin? Erst den Antrag stellen',
      ar: 'إقامتك تنتهي قريبا ولا يوجد موعد؟ قدّم الطلب أولا',
      th: 'วีซ่าใกล้หมดแต่จองคิวไม่ได้? ยื่นคำร้องไปก่อน',
    },
  },
  {
    id: 't01 · the letter',
    spec: {
      ...require('../../assets/poster-layers/t01/spec.json'),
      base: require('../../assets/poster-layers/t01/base.jpg'),
      subject: require('../../assets/poster-layers/t01/subject.webp'),
    },
    words: { zh: '先别慌', en: "don't panic", de: 'keine Panik', ar: 'لا تقلق', th: 'อย่าเพิ่งตกใจ' },
    titles: {
      zh: '德国来信，先看这 4 个词',
      en: 'A letter from Germany? Read these 4 words first',
      de: 'Post vom Amt? Erst diese 4 Wörter lesen',
      ar: 'وصلتك رسالة في ألمانيا؟ اقرأ هذه الكلمات الأربع أولا',
      th: 'ได้จดหมายจากเยอรมนี? อ่าน 4 คำนี้ก่อน',
    },
  },
];

const POSTER_CASES: { label: string; word: string; title: string; spec?: Partial<PosterSpec> }[] = [
  { label: 'machine translation of 慢慢来', word: 'take your time', title: POSTER_SAMPLES[0].titles.en },
  { label: 'one long compound', word: 'Ankunftsbescheinigung', title: POSTER_SAMPLES[0].titles.de },
  {
    label: 'long German title',
    word: 'langsam',
    title: 'Wie lange es bis zum ersten Freund in Deutschland dauerte, und warum das auch nach einem Jahr noch völlig normal ist',
  },
  { label: 'long Thai word', word: 'ค่อยเป็นค่อยไป', title: POSTER_SAMPLES[0].titles.th },
  { label: 'Russian: the Chinese serif has Cyrillic', word: 'не спеши', title: 'Сколько времени ушло на первого друга' },
  { label: 'Japanese: the Chinese serif has kana', word: 'ゆっくり', title: 'ドイツで最初の友達ができるまで' },
  { label: 'Hindi: system face', word: 'धीरे धीरे', title: 'जर्मनी में पहला दोस्त बनने में कितना समय लगा' },
  { label: 'no word', word: '', title: POSTER_SAMPLES[0].titles.en },
  { label: 'no title', word: 'slow', title: '' },
  { label: 'layers still loading', word: 'slow', title: POSTER_SAMPLES[0].titles.en, spec: { base: '', subject: '' } },
  { label: 'no cut-out: the word behind it', word: '慢慢来', title: POSTER_SAMPLES[0].titles.zh, spec: { subject: '' } },
];

function PosterCard({ label, ...cover }: { label: string } & ComponentProps<typeof PosterCover>) {
  return (
    <View testID="dev.poster" style={{ width: cover.width }}>
      <View style={{ borderRadius: 12, overflow: 'hidden' }}>
        <PosterCover {...cover} />
      </View>
      <Text style={{ fontSize: 10, color: colors.textMuted, paddingTop: 4 }}>{label}</Text>
    </View>
  );
}

function posterPost(
  sample: (typeof POSTER_SAMPLES)[number],
  { id = 'poster', version = 1, spec }: { id?: string; version?: number; spec?: Partial<PosterSpec> } = {},
): CommunityPost {
  return {
    ...PACK_POSTS[0],
    id,
    media_items: [],
    title: sample.titles.zh,
    translated_title: sample.titles.en,
    translated_cover_word: sample.words.en,
    cover_spec: { v: version, poster: { ...sample.spec, word: sample.words.zh, ...spec } },
  };
}

function PosterRows() {
  const sample = POSTER_SAMPLES[0];
  return (
    <View>
      {POSTER_SAMPLES.map(({ id, spec, words, titles }) => (
        <View key={id}>
          <SectionLabel>{`Poster ${id} — the word and title follow the reader`}</SectionLabel>
          <ScrollView horizontal contentContainerStyle={{ gap: 10, paddingHorizontal: 10 }}>
            {POSTER_LOCALES.map((locale) => (
              <PosterCard key={locale} label={locale} spec={spec} word={words[locale]} title={titles[locale]} width={184.5} />
            ))}
          </ScrollView>
        </View>
      ))}

      <SectionLabel>Hard cases and states</SectionLabel>
      <ScrollView horizontal contentContainerStyle={{ gap: 10, paddingHorizontal: 10 }}>
        {POSTER_CASES.map(({ label, word, title, spec }) => (
          <PosterCard key={label} label={label} spec={{ ...sample.spec, ...spec }} word={word} title={title} width={184.5} />
        ))}
      </ScrollView>

      <SectionLabel>The smallest phone, a wide column</SectionLabel>
      <ScrollView horizontal contentContainerStyle={{ gap: 10, paddingHorizontal: 10, alignItems: 'flex-start' }}>
        {POSTER_LOCALES.map((locale) => (
          <PosterCard key={locale} label={`${locale} · 148dp`} spec={sample.spec} word={sample.words[locale]} title={sample.titles[locale]} width={148} />
        ))}
        <PosterCard label="de · 490dp" spec={sample.spec} word={sample.words.de} title={sample.titles.de} width={490} />
      </ScrollView>

      <SectionLabel>The real feed card — a text post beside a poster post in one phone column</SectionLabel>
      <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 10, alignItems: 'flex-start' }}>
        <View style={{ width: 184.5 }}>
          <CommunityPostCard post={{ ...PACK_POSTS[0], media_items: [] }} onPress={() => {}} columnWidth={190.5} />
        </View>
        <View style={{ width: 184.5 }} testID="dev.poster.card">
          <CommunityPostCard post={posterPost(sample)} onPress={() => {}} columnWidth={190.5} />
        </View>
      </View>

      <SectionLabel>The real feed card — browser column</SectionLabel>
      <View style={{ width: 484, marginLeft: 10 }} testID="dev.poster.card">
        <CommunityPostCard post={posterPost(sample)} onPress={() => {}} columnWidth={490} />
      </View>

      <SectionLabel>Falls back to the text cover — dead layer · a version this build has not heard of · damaged row</SectionLabel>
      <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 10, alignItems: 'flex-start' }}>
        {[
          posterPost(sample, { id: 'dead-layer', spec: { base: 'https://media.postervia.app/posters/gone/base.jpg' } }),
          posterPost(sample, { id: 'future-spec', version: 2 }),
          posterPost(sample, { id: 'damaged-row', spec: { subject_grid: undefined as unknown as string[] } }),
        ].map((post) => (
          <View key={post.id} style={{ width: 184.5 }} testID="dev.poster.fallback">
            <CommunityPostCard post={post} onPress={() => {}} columnWidth={190.5} />
          </View>
        ))}
      </View>
    </View>
  );
}

/*
 * Shop announcements (D-202): the magazine cover and the arch, each with a
 * product photo and without. The category and "open since" follow the app's
 * language; switch it in the settings to see de and zh. Photos are Wikimedia
 * Commons thumbnails (CC BY-SA, credits in outputs/shop-cover-templates-2026-12).
 */
const COMMONS = 'https://thumb.wikimedia.org/wikipedia/commons/thumb';
const SHOP_PHOTOS = {
  pastry: `${COMMONS}/d/d3/Franzbroetchen.wmt.jpg/500px-Franzbroetchen.wmt.jpg`,
  coffee: `${COMMONS}/6/6b/Flat_white_coffee_with_pretty_feather_pattern.jpg/500px-Flat_white_coffee_with_pretty_feather_pattern.jpg`,
  ceramics: `${COMMONS}/1/1c/Handmade_Ceramic_Mugs_%28made_and_photographed_by_Liina_Potter%29.jpg/500px-Handmade_Ceramic_Mugs_%28made_and_photographed_by_Liina_Potter%29.jpg`,
  polo: `${COMMONS}/f/fc/Pineapple_bun_with_butter_from_Kim_Kee_Cafe.jpg/500px-Pineapple_bun_with_butter_from_Kim_Kee_Cafe.jpg`,
};

function shopSpec(over: Partial<ShopSpec>): ShopSpec {
  return {
    merchant_user_id: 'dev-shop',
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
    ...over,
  };
}

function shopProducts(items: [string, number | null, string | null][]): ProductCard[] {
  return items.map(([name, cents, photo], index) => ({
    id: `dev-product-${index}`,
    merchant_user_id: 'dev-shop',
    name,
    price_gross_cents: cents,
    currency: 'EUR',
    cover_url: photo,
    status: 'active',
  })) as ProductCard[];
}

const BAKERY = shopProducts([
  ['Franzbrötchen', 280, SHOP_PHOTOS.pastry],
  ['Sauerteigbrot', 650, null],
  ['Filterkaffee', null, null],
]);
const TEAHOUSE = shopProducts([
  ['菠萝油', 390, SHOP_PHOTOS.polo],
  ['叉烧饭', 1290, null],
  ['港式奶茶', 450, null],
]);

const SHOP_SAMPLES: { label: string; shop: ShopSpec; products: ProductCard[]; word?: string; palette: number }[] = [
  { label: 'bakery · photo', shop: shopSpec({}), products: BAKERY, palette: 0 },
  {
    label: 'own category · long compound · no photo',
    shop: shopSpec({
      name: `Änderungs${SOFT_HYPHEN}schneiderei Ayşe`,
      category: 'other',
      category_other: 'Schneiderei',
      category_label: 'Tailor',
      street: 'Sonnenallee 88',
      opened_year: 2008,
    }),
    products: shopProducts([
      ['Hose kürzen', 1200, null],
      ['Reißverschluss ersetzen', 1800, null],
      ['Kleid ändern', null, null],
    ]),
    palette: 1,
  },
  { label: 'Chinese · photo', shop: shopSpec({ name: '广州玫瑰茶餐厅', category: 'restaurant', street: 'Kantstraße 30' }), products: TEAHOUSE, palette: 2 },
  {
    label: 'online · no prices',
    shop: shopSpec({
      name: 'Kaya Keramik',
      kind: 'online',
      category: 'other',
      category_other: 'Keramik',
      category_label: 'Pottery',
      street: null,
      city: null,
      website_host: 'kaya-keramik.de',
      opened_year: 2021,
    }),
    products: shopProducts([
      ['Becher, handgedreht', null, SHOP_PHOTOS.ceramics],
      ['Kleine Schale', null, null],
    ]),
    palette: 3,
  },
  {
    label: 'café · photo',
    shop: shopSpec({ name: `Kaffeebar Zucker${SOFT_HYPHEN}bäckerin`, category: 'cafe', street: 'Pannierstraße 4' }),
    products: shopProducts([
      ['Flat White', 380, SHOP_PHOTOS.coffee],
      ['Käsekuchen', 420, null],
    ]),
    palette: 0,
  },
  { label: 'no products at all', shop: shopSpec({ name: 'Morgenrot', opened_year: null }), products: [], palette: 1 },
];

function ShopCard({
  label,
  template,
  width,
  sample,
}: {
  label: string;
  template: ShopTemplate;
  width: number;
  sample: (typeof SHOP_SAMPLES)[number];
}) {
  return (
    <View testID="dev.shop" style={{ width }}>
      <View style={{ borderRadius: 12, overflow: 'hidden' }}>
        <ShopCover
          shop={sample.shop}
          template={template}
          products={sample.products}
          translatedWord={sample.word}
          palette={sample.palette}
          width={width}
        />
      </View>
      <Text style={{ fontSize: 10, color: colors.textMuted, paddingTop: 4 }}>{label}</Text>
    </View>
  );
}

function shopPost(sample: (typeof SHOP_SAMPLES)[number], template: ShopTemplate, id: string): CommunityPost {
  return {
    ...PACK_POSTS[0],
    id,
    media_items: [],
    title: sample.shop.name,
    translated_title: null,
    translated_cover_word: sample.word ?? null,
    cover_palette: sample.palette,
    cover_spec: { v: 1, shop: { ...sample.shop, template } },
    products: sample.products,
  } as CommunityPost;
}

function ShopRows() {
  return (
    <View>
      {(['magazine', 'arch'] as const).map((template) => (
        <View key={template}>
          <SectionLabel>{`Shop announcement — ${template}`}</SectionLabel>
          <ScrollView horizontal contentContainerStyle={{ gap: 10, paddingHorizontal: 10, alignItems: 'flex-start' }}>
            {SHOP_SAMPLES.map((sample) => (
              <ShopCard key={sample.label} label={sample.label} template={template} width={184.5} sample={sample} />
            ))}
          </ScrollView>
        </View>
      ))}

      <SectionLabel>The smallest phone, a wide column</SectionLabel>
      <ScrollView horizontal contentContainerStyle={{ gap: 10, paddingHorizontal: 10, alignItems: 'flex-start' }}>
        <ShopCard label="magazine · 148dp" template="magazine" width={148} sample={SHOP_SAMPLES[1]} />
        <ShopCard label="arch · 148dp" template="arch" width={148} sample={SHOP_SAMPLES[1]} />
        <ShopCard label="magazine · 490dp" template="magazine" width={490} sample={SHOP_SAMPLES[0]} />
      </ScrollView>

      <SectionLabel>The real feed card — the two covers side by side in one phone column</SectionLabel>
      <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 10, alignItems: 'flex-start' }}>
        <View style={{ width: 184.5 }} testID="dev.shop.card">
          <CommunityPostCard post={shopPost(SHOP_SAMPLES[0], 'magazine', 'shop-a')} onPress={() => {}} columnWidth={190.5} />
        </View>
        <View style={{ width: 184.5 }} testID="dev.shop.card">
          <CommunityPostCard post={shopPost(SHOP_SAMPLES[2], 'arch', 'shop-b')} onPress={() => {}} columnWidth={190.5} />
        </View>
      </View>

      <SectionLabel>A photo that never arrives — the cover without a photo</SectionLabel>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 10, alignItems: 'flex-start' }}>
        {(['magazine', 'arch'] as const).map((template) => (
          <ShopCard
            key={template}
            label={`${template} · dead photo`}
            template={template}
            width={184.5}
            sample={{
              ...SHOP_SAMPLES[0],
              products: shopProducts([['Franzbrötchen', 280, 'https://media.postervia.app/products/gone.jpg']]),
            }}
          />
        ))}
      </View>
    </View>
  );
}

export default function PlazaCoverGallery() {
  const { wall, poster, shop } = useLocalSearchParams<{ wall?: string; poster?: string; shop?: string }>();
  if (shop) {
    return (
      <Screen>
        <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
          <ShopRows />
        </ScrollView>
      </Screen>
    );
  }
  if (poster) {
    return (
      <Screen>
        <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
          <PosterRows />
        </ScrollView>
      </Screen>
    );
  }
  if (wall) {
    return (
      <Screen>
        <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: 48 }}>
          <PhoneWall />
        </ScrollView>
      </Screen>
    );
  }
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
        <PosterRows />
        <PackRows />
        <TheirColoursRow />
        <FamilyRows />
        <PagesRow />
        {CASES.map((testCase) => (
          <View key={testCase.post.id}>
            <SectionLabel>{testCase.label}</SectionLabel>
            <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 10, alignItems: 'flex-start' }}>
              {WIDTHS.map((width) => (
                <View key={width}>
                  <View style={{ width, borderRadius: 12, overflow: 'hidden' }}>
                    <PostCover post={testCase.post} width={width} />
                  </View>
                  <Text style={{ fontSize: 10, color: colors.textMuted, paddingTop: 4 }}>{width}dp</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}
