/**
 * The feed card's three quiet failures (2026-08-29).
 *
 * All three came out of one recording of the Plaza and none of them would have
 * failed a typecheck:
 *
 *  - A recycled FlashList cell kept the previous post's picture on screen
 *    until the new one decoded, so a post wore someone else's photo for a
 *    second or two. `recyclingKey` is the whole fix and nothing renders
 *    differently without it, which is exactly why it needs a test.
 *  - The Editor chip does not shrink and the author name does, so in a 148dp
 *    column the name was squeezed to zero and every seeded card read
 *    ".. Editor" with no author on it.
 *  - Every card printed "0" next to the heart, which is a report on how empty
 *    the room is rather than an invitation.
 */

import { render } from '@testing-library/react-native';

import { CommunityPostCard } from '../CommunityPostCard';
import * as PostCoverModule from '../../../components/community/PostCover';
import * as PosterCoverModule from '../../../components/community/PosterCover';
import * as ShopCoverModule from '../../../components/community/ShopCover';
import type { CommunityPost } from '../useCommunity';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return { Image: (props: object) => <View testID="expo-image" {...props} /> };
});
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('../../../hooks/useCoverFaceReady', () => ({
  useCoverFaceReady: () => true,
  useCoverFacesReady: () => undefined,
}));
jest.mock('../../../store/authStore', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { id: 'viewer-1' } }),
}));
// Mocked outright rather than spread over the real module: importing it for
// real pulls in queryClient -> AsyncStorage, which has no native module here.
jest.mock('../useCommunity', () => ({
  isVideoMedia: (media: { mime_type?: string }) =>
    Boolean(media?.mime_type?.startsWith('video/')),
  useMarkCommunityHelpful: () => ({ mutate: jest.fn() }),
  useUnmarkCommunityHelpful: () => ({ mutate: jest.fn() }),
  useHidePost: () => ({ mutate: jest.fn() }),
}));
jest.mock('../../../context/LanguageContext', () => ({
  useLanguage: () => ({
    langCode: 'en',
    t: {
      common: { cancel: 'Cancel' },
      plaza: {
        type_guide: 'Guide',
        hide_post: 'Hide',
        hide_post_confirm_body: 'Hide this post?',
        more_actions_title: 'More',
        task_card_event: 'Event',
        official_account_label: 'Official account',
        official_account_chip: 'Editor',
        translated_from: 'Translated from',
        show_original: 'Show original',
        show_translation: 'Show translation',
      },
      video: { status_rejected: 'Rejected', status_in_review: 'In review' },
      merchant: {
        category_bakery: 'Bakery',
        opened_since: 'Open since {date}',
        ask_in_shop: 'Ask in the shop',
      },
    },
  }),
}));
jest.mock('../../../components/ActionSheet', () => ({ ActionSheet: () => null }));

const AUTHOR_NAME = 'Magdalena';

function makePost(overrides: Partial<CommunityPost> = {}): CommunityPost {
  return {
    id: 'post-abc',
    title: 'Walk the old runway at Tempelhof',
    body: 'Body text',
    post_type: 'guide',
    helpful_count: 0,
    viewer_marked_helpful: false,
    moderation_status: 'approved',
    action_candidates: [],
    media_items: [
      {
        id: 'media-1',
        media_url: 'https://media.postervia.app/a.jpg',
        thumb_url: null,
        mime_type: 'image/jpeg',
        width: 1200,
        height: 900,
      },
    ],
    author: {
      id: 'author-1',
      display_name: AUTHOR_NAME,
      avatar_url: 'https://media.postervia.app/avatar.jpg',
      account_kind: 'official',
      is_verified: false,
    },
    ...overrides,
  } as unknown as CommunityPost;
}

type Screen = Awaited<ReturnType<typeof render>>;

function images(tree: Screen) {
  return tree.getAllByTestId('expo-image');
}

describe('CommunityPostCard', () => {

  it('sizes a text cover from the column the list hands it, before any layout event', async () => {
    // The browser wall: feedGrid knows the column is 490 and the cell pads 3dp
    // either side. Seeding from it is what keeps the cover from drawing a
    // phone-sized title in the top-left quarter of a desktop card (2026-10-05).
    const drawn = jest.spyOn(PostCoverModule, 'PostCover');
    const widths = () => drawn.mock.calls.map(([props]) => props.width);

    await render(<CommunityPostCard post={makePost({ media_items: [] })} columnWidth={490} />);
    expect(widths()).toContain(484);

    drawn.mockClear();
    await render(<CommunityPostCard post={makePost({ media_items: [] })} />);
    expect(widths()).toContain(184.5);
    drawn.mockRestore();
  });
  it('keys every picture to the post it belongs to, so a recycled cell clears', async () => {
    const tree = await render(<CommunityPostCard post={makePost()} />);
    const keys = images(tree).map((node) => node.props.recyclingKey);

    // Cover keyed to the post, avatar keyed to the author: the byline is
    // recycled independently of the picture above it.
    expect(keys).toContain('post-abc');
    expect(keys).toContain('author-1');
    expect(keys.every((key: unknown) => typeof key === 'string' && key.length > 0)).toBe(true);
  });

  it('renders the author name in full rather than letting the chip squeeze it out', async () => {
    const tree = await render(<CommunityPostCard post={makePost()} />);

    expect(tree.getByText(AUTHOR_NAME)).toBeTruthy();
  });

  it('does not print a helpful count of zero', async () => {
    const tree = await render(<CommunityPostCard post={makePost()} />);

    expect(tree.queryByText('0')).toBeNull();
  });

  it('prints the helpful count once there is one', async () => {
    const tree = await render(<CommunityPostCard post={makePost({ helpful_count: 7 })} />);

    expect(tree.getByText('7')).toBeTruthy();
  });

  it('keeps the Editor chip off the cover of a seeded card', async () => {
    // D-140: the disclosure moved to the detail header and the author profile.
    // The card is a preview; the reader meets the chip where the words are.
    const tree = await render(<CommunityPostCard post={makePost()} />);

    expect(tree.queryByTestId('account.official-chip')).toBeNull();
  });

  it('keeps it off the drawn cover a text post gets too', async () => {
    const tree = await render(<CommunityPostCard post={makePost({ media_items: [] })} />);

    expect(tree.queryByTestId('account.official-chip')).toBeNull();
  });

  it('draws the post its own cover when the picture never arrives', async () => {
    // lisum's wall, 2026-09-15: three cards were solid black rectangles with a
    // title under them. The slot's near-black is the moment before a picture
    // decodes; nothing turned it back into anything when the picture failed —
    // a dead URL, an R2 host that is not wired up, an iPhone HEIC the browser
    // cannot decode. A post always has words, so it always has a cover.
    const { act } = require('@testing-library/react-native');
    const tree = await render(<CommunityPostCard post={makePost()} />);

    const cover = images(tree).find((node) => node.props.onError);
    expect(cover).toBeTruthy();
    await act(async () => {
      cover!.props.onError();
    });

    // The photo is gone and the drawn cover is in its place: the rubric the
    // drawn cover prints is the proof, since the photo branch has no rubric.
    expect(images(tree).some((node) => node.props.onError)).toBe(false);
  });

  it('does not hand one post\'s failed picture to the next post a recycled cell shows', async () => {
    // 2026-10-07 recording: "Big show on Friedrichstraße" drew a text cover in
    // the feed while its detail showed the photo. The cell had failed on an
    // earlier post, and with the Image unmounted nothing could clear the flag.
    const { act } = require('@testing-library/react-native');
    const tree = await render(<CommunityPostCard post={makePost()} />);
    await act(async () => {
      images(tree).find((node) => node.props.onError)!.props.onError();
    });

    const next = makePost({ id: 'post-xyz' });
    next.media_items = [{ ...next.media_items[0], id: 'media-2', media_url: 'https://media.postervia.app/b.jpg' }];
    await tree.rerender(<CommunityPostCard post={next} />);

    expect(images(tree).some((node) => node.props.recyclingKey === 'post-xyz')).toBe(true);
  });

  describe('a poster post', () => {
    const coverSpec = {
      v: 1,
      poster: {
        base: 'https://media.postervia.app/posters/a/base.jpg',
        subject: 'https://media.postervia.app/posters/a/subject.webp',
        word: 'langsam',
        paper: '#FBF0DE',
        ink: '#668C1C',
        title_ink: '#3B5110',
        word_box: { x: 0.016, y: 0.245, w: 0.968, h: 0.36 },
        title_box: { x: 0.06, y: 0.05, w: 0.88, h: 0.183 },
        subject_grid: [],
      },
    };
    const posterPost = (overrides: Partial<CommunityPost> = {}) =>
      makePost({ media_items: [], cover_spec: coverSpec, ...overrides });

    function spies() {
      const poster = jest.spyOn(PosterCoverModule, 'PosterCover');
      const text = jest.spyOn(PostCoverModule, 'PostCover');
      return { poster, text };
    }

    afterEach(() => jest.restoreAllMocks());

    it('draws the poster in the reader\'s language, from the column it is given', async () => {
      const { poster, text } = spies();
      await render(
        <CommunityPostCard
          post={posterPost({ translated_cover_word: 'slow', translated_title: 'The first friend' })}
          columnWidth={490}
        />,
      );
      const props = poster.mock.calls[0][0];
      expect(props).toMatchObject({ word: 'slow', title: 'The first friend', width: 484 });
      expect(text).not.toHaveBeenCalled();
    });

    it('pins the height before layout, so the column does not jump when the width arrives', async () => {
      const tree = await render(<CommunityPostCard post={posterPost()} />);
      expect(tree.getByTestId('plaza.card.poster').props.style).toMatchObject({ aspectRatio: 3 / 4 });
    });

    it('leaves a post with a picture on its picture', async () => {
      const { poster } = spies();
      await render(<CommunityPostCard post={makePost({ cover_spec: coverSpec })} />);
      expect(poster).not.toHaveBeenCalled();
    });

    it('falls back to the text cover when a layer will not load', async () => {
      const { act } = require('@testing-library/react-native');
      const { text } = spies();
      const tree = await render(<CommunityPostCard post={posterPost()} />);
      expect(text).not.toHaveBeenCalled();

      await act(async () => {
        tree.getByTestId('poster.base').props.onError();
      });
      expect(text).toHaveBeenCalled();
      expect(tree.queryByTestId('poster.word-box')).toBeNull();
    });

    it('does not carry a failure over to the next post in a recycled cell', async () => {
      const { act } = require('@testing-library/react-native');
      const tree = await render(<CommunityPostCard post={posterPost()} />);
      await act(async () => {
        tree.getByTestId('poster.base').props.onError();
      });

      const next = posterPost({
        id: 'post-xyz',
        cover_spec: {
          ...coverSpec,
          poster: { ...coverSpec.poster, base: 'https://media.postervia.app/posters/b/base.jpg' },
        },
      });
      await tree.rerender(<CommunityPostCard post={next} />);
      expect(tree.queryByTestId('poster.word-box')).toBeTruthy();
    });

    it('draws the text cover for a spec from a newer app', async () => {
      const { poster, text } = spies();
      await render(<CommunityPostCard post={posterPost({ cover_spec: { ...coverSpec, v: 2 } })} />);
      expect(poster).not.toHaveBeenCalled();
      expect(text).toHaveBeenCalled();
    });
  });

  describe('a shop announcement', () => {
    const shopSpec = {
      v: 1,
      shop: {
        merchant_user_id: 'm1',
        template: 'arch',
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
      },
    };
    const products = [
      {
        id: 'prod-1',
        merchant_user_id: 'm1',
        name: 'Franzbrötchen',
        price_gross_cents: 280,
        currency: 'EUR',
        cover_url: null,
        status: 'active',
      },
    ];
    const shopPost = (overrides: Partial<CommunityPost> = {}) =>
      makePost({ media_items: [], cover_spec: shopSpec, products, cover_palette: 6, ...overrides } as Partial<CommunityPost>);

    afterEach(() => jest.restoreAllMocks());

    it('draws the shop from its spec and products, in the template the backend chose', async () => {
      const shop = jest.spyOn(ShopCoverModule, 'ShopCover');
      const text = jest.spyOn(PostCoverModule, 'PostCover');
      await render(<CommunityPostCard post={shopPost()} columnWidth={490} />);
      expect(shop.mock.calls[0][0]).toMatchObject({
        shop: shopSpec.shop,
        template: 'arch',
        products,
        palette: 6,
        width: 484,
      });
      expect(text).not.toHaveBeenCalled();
    });

    it('pins the height before layout, like the poster', async () => {
      const tree = await render(<CommunityPostCard post={shopPost()} />);
      expect(tree.getByTestId('plaza.card.shop').props.style).toMatchObject({ aspectRatio: 3 / 4 });
    });

    it('leaves a post with a picture on its picture', async () => {
      const shop = jest.spyOn(ShopCoverModule, 'ShopCover');
      const post = makePost({ cover_spec: shopSpec } as Partial<CommunityPost>);
      await render(<CommunityPostCard post={post} />);
      expect(shop).not.toHaveBeenCalled();
    });

    it('draws the text cover for a spec from a newer app', async () => {
      const shop = jest.spyOn(ShopCoverModule, 'ShopCover');
      const text = jest.spyOn(PostCoverModule, 'PostCover');
      await render(<CommunityPostCard post={shopPost({ cover_spec: { ...shopSpec, v: 2 } } as Partial<CommunityPost>)} />);
      expect(shop).not.toHaveBeenCalled();
      expect(text).toHaveBeenCalled();
    });
  });

  it('shows no chip for a post by a real person', async () => {
    const post = makePost();
    const tree = await render(
      <CommunityPostCard
        post={{
          ...post,
          author: { ...post.author, account_kind: 'user', display_name: 'Lisumchen' },
        } as CommunityPost}
      />,
    );

    expect(tree.queryByTestId('account.official-chip')).toBeNull();
    expect(tree.getByText('Lisumchen')).toBeTruthy();
  });
});
