import { PlanWhenSheet } from '../../components/odyssey/PlanWhenSheet';
import { openExternalUrl } from '../../lib/links';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { InfiniteData, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Linking,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ViewShot from 'react-native-view-shot';

import { useLanguage } from '../../context/LanguageContext';
import { detailMediaHeight, detailMediaHeightFor } from '../../lib/cardAspect';
import { WIDE_LAYOUT_MIN_WIDTH } from '../../theme/layout';
import { requireSignIn } from '../../store/signInPromptStore';
import { paginateBody } from '../../lib/coverPages';
import { PostCover } from '../../components/community/PostCover';
import { PosterCover } from '../../components/community/PosterCover';
import { ShopCover } from '../../components/community/ShopCover';
import { posterOf } from '../../lib/posterCover';
import { shopOf } from '../../lib/shopCover';
import { PostUpdateBanner } from '../../components/community/PostUpdateBanner';
import { PostCoverPage } from '../../components/community/PostCoverPage';
import { formatDisplayLocation } from '../../lib/displayLocation';
import { formatEventTime } from '../../lib/eventTime';
import { normalizeMapUrl } from '../../lib/maps';
import { resolveMediaUrl } from '../../lib/media';
import { useAuthStore } from '../../store/authStore';
import { usePlazaComposeIntentStore } from '../../store/plazaComposeIntentStore';
import { useBlockUser } from '../../features/social/useSocial';
import { ActionSheet, type ActionSheetAction } from '../../components/ActionSheet';
import { StoryShareCard } from '../../components/StoryShareCard';
import { ShareSheet } from '../../components/ShareSheet';
import { VideoFullscreenModal } from '../../components/community/VideoFullscreenModal';
import { ReportSheet } from '../../components/ReportSheet';
import { Toast, type ToastMessage } from '../../components/Toast';
import { CommentComposerSheet, type CommentComposerInput } from './CommentComposerSheet';
import { CommunityPostComments } from './CommunityPostComments';
import { RelatedPostsSection } from './RelatedPostsSection';
import { CommunityPostImageViewer } from './CommunityPostImageViewer';
import { TranslatedText } from './TranslatedText';
import { withSeedFeedContext } from './postDetailSeed';
import { useDetailDwellTracking } from './useDetailDwellTracking';
import { getLocationEntries, getSourceHost } from './postLocation';
import {
  CommunityComment,
  CommunityFeedPage,
  CommunityPost,
  getCommunitySessionId,
  isVideoMedia,
  useAddActionToOdysseys,
  useCommunityPost,
  useCreateCommunityComment,
  useDeleteCommunityPost,
  useEditComment,
  useFollowUser,
  useHidePost,
  useMarkCommunityHelpful,
  useUnmarkCommunityHelpful,
  useSaveCommunityPost,
  useUnsaveCommunityPost,
  useRecordPostView,
  useTrackCommunityEvents,
  useUnfollowUser,
  useUpdatePostVisibility,
} from './useCommunity';
import { OfficialChip, isOfficialAuthor } from '../../components/OfficialChip';
import { VerifiedBadge } from '../../components/VerifiedBadge';
import { PostProductCards } from '../../components/merchant/PostProductCards';
import { ShopChip } from '../../components/merchant/ShopChip';
import { PrivacyMask, PrivateText } from '../../components/PrivacyMask';

/** Where on screen the card that opened this sat, in window coordinates. */
export interface CardOrigin {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Props {
  post: CommunityPost | null;
  visible: boolean;
  onClose: () => void;
  onEditPost?: (post: CommunityPost) => void;
  /** Wide layouts only: the rect the detail grows out of (D-141). */
  origin?: CardOrigin | null;
}

/**
 * The frame the detail is presented in.
 *
 * On a phone it is nothing: a full-screen native Modal sliding up is what the
 * platform does and what the reader expects, and this component hands its
 * children straight through.
 *
 * On a browser it is the thing lisum filmed on 2026-09-15. Three parts, and
 * each was measured off that recording rather than guessed:
 *
 *  - The wall does NOT go dark. It is veiled in WHITE to about a third of its
 *    contrast and stays exactly where it was, so the reader can still see the
 *    shape of the page they came from and lands back in the same place when
 *    they close. (The modal never unmounts the feed, so the scroll position
 *    was never at risk — the veil is what makes that visible.)
 *  - The sheet GROWS OUT OF THE CARD that was clicked, rather than appearing
 *    in the middle or sliding from an edge. That is what ties the thing you
 *    are now reading to the thing you just pointed at.
 *  - It takes about 220ms, ease-out. I timed it across frames at 55fps: the
 *    sheet is a small translucent ghost at 4.92s and full size at 5.08s.
 */
/**
 * A text post's body, drawn as a swipeable stack of pages (D-142).
 *
 * Xiaohongshu's composer turns an article into a stack of cards and the stack
 * IS the note. Ours cannot be: the body is translated per reader, carries
 * links and has to stay selectable, so the pages are drawn at read time and
 * the ordinary text stays underneath, untouched. The stack is a second way
 * through the same post, not a replacement for the first.
 *
 * Which is also why it may quietly refuse. One page is a cover, not a stack,
 * and a post with nothing to pour gets no pager at all rather than a pager
 * with a single card in it.
 */
function PostCoverPager({ post, maxWidth }: { post: CommunityPost; maxWidth: number }) {
  const [index, setIndex] = useState(0);
  const pages = useMemo(
    () => paginateBody(post.translated_body ?? post.body, post.cover_template),
    [post.translated_body, post.body, post.cover_template],
  );
  const poster = useMemo(() => posterOf(post), [post.cover_spec, post.translated_cover_word]);
  const [failedPoster, setFailedPoster] = useState<string | null>(null);
  const posterKey = poster ? String(poster.spec.base) : null;
  const shop = useMemo(() => (poster ? null : shopOf(post)), [poster, post.cover_spec]);
  const total = pages.length + 1;
  const width = Math.min(maxWidth, 520);

  // On its own, with the body as ordinary text under it: a 3:4 poster and the
  // square body pages cannot share one pager height.
  if (poster && failedPoster !== posterKey) {
    return (
      <View style={{ alignItems: 'center', paddingTop: 12 }}>
        <View style={{ width, borderRadius: 16, overflow: 'hidden' }}>
          <PosterCover
            spec={poster.spec}
            word={poster.word}
            title={post.translated_title ?? post.title}
            width={width}
            onError={() => setFailedPoster(posterKey)}
          />
        </View>
      </View>
    );
  }
  if (shop) {
    return (
      <View style={{ alignItems: 'center', paddingTop: 12 }}>
        <View style={{ width, borderRadius: 16, overflow: 'hidden' }}>
          <ShopCover
            shop={shop.shop}
            template={shop.template}
            products={post.products ?? []}
            translatedWord={post.translated_cover_word}
            palette={post.cover_palette ?? 0}
            width={width}
          />
        </View>
      </View>
    );
  }
  if (total < 2) return null;

  return (
    <View style={{ alignItems: 'center', paddingTop: 12 }}>
      <View style={{ width }}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          onMomentumScrollEnd={(event) => {
            setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
          }}
          testID="plaza.detail.cover-pager"
        >
          <View style={{ width, borderRadius: 16, overflow: 'hidden' }}>
            <PostCover post={post} width={width} />
          </View>
          {pages.map((page, pageIndex) => (
            <View key={pageIndex} style={{ width, borderRadius: 16, overflow: 'hidden' }}>
              <PostCoverPage
                post={post}
                page={page}
                width={width}
                pageNumber={pageIndex + 2}
                pageCount={total}
              />
            </View>
          ))}
        </ScrollView>

        {/* The counter the photo pager already uses, so a text post and a
            photo post report their length the same way. */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: 10,
            top: 10,
            borderRadius: 999,
            paddingHorizontal: 9,
            paddingVertical: 3,
            backgroundColor: 'rgba(17, 17, 17, 0.45)',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {`${index + 1}/${total}`}
          </Text>
        </View>
      </View>
    </View>
  );
}

function DetailFrame({
  wide,
  origin,
  visible,
  onClose,
  children,
}: {
  wide: boolean;
  origin?: CardOrigin | null;
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!wide) return;
    if (!visible) {
      progress.setValue(0);
      return;
    }
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [wide, visible, progress]);

  if (!wide) return <>{children}</>;

  const { width: sheetWidth, height: sheetHeight } = wideSheetSize(windowWidth, windowHeight);
  const left = (windowWidth - sheetWidth) / 2;
  const top = (windowHeight - sheetHeight) / 2;

  // Without a measured card the sheet still animates, just from its own
  // centre — a search result opened by keyboard has no rect to grow from.
  const startScale = origin ? Math.max(0.2, Math.min(1, origin.width / sheetWidth)) : 0.88;
  const dx = origin ? origin.x + origin.width / 2 - (left + sheetWidth / 2) : 0;
  const dy = origin ? origin.y + origin.height / 2 - (top + sheetHeight / 2) : 0;

  return (
    <View style={{ flex: 1 }}>
      <Animated.View
        style={{
          ...StyleSheet.absoluteFillObject,
          backgroundColor: 'rgba(255, 248, 241, 0.72)',
          opacity: progress,
        }}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          testID="plaza.detail.scrim"
        />
      </Animated.View>
      <Animated.View
        style={{
          position: 'absolute',
          left,
          top,
          width: sheetWidth,
          height: sheetHeight,
          borderRadius: 20,
          overflow: 'hidden',
          backgroundColor: '#FFF8F1',
          shadowColor: '#7A4A2C',
          shadowOpacity: 0.18,
          shadowRadius: 40,
          shadowOffset: { width: 0, height: 18 },
          elevation: 12,
          opacity: progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0.8, 1] }),
          transform: [
            { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [dx, 0] }) },
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) },
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [startScale, 1] }) },
          ],
        }}
      >
        {children}
      </Animated.View>
    </View>
  );
}


function formatDate(value: string | null | undefined, langCode: string) {
  if (!value) return null;
  try {
    return new Intl.DateTimeFormat(langCode, { dateStyle: 'medium' }).format(new Date(value));
  } catch {
    return value;
  }
}

function Avatar({
  name,
  avatarUrl,
  size = 36,
}: {
  name: string;
  avatarUrl?: string | null;
  size?: number;
}) {
  const resolvedAvatarUrl = resolveMediaUrl(avatarUrl);

  if (resolvedAvatarUrl) {
    return (
      <Image
        source={resolvedAvatarUrl}
        contentFit="cover"
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }

  return (
    <View
      className="items-center justify-center rounded-full"
      style={{ width: size, height: size, backgroundColor: '#FFE6EA' }}
    >
      <Text style={{ color: '#F67673', fontSize: Math.max(12, Math.floor(size * 0.38)), fontWeight: '700' }}>
        {name.trim().slice(0, 1).toUpperCase() || 'N'}
      </Text>
    </View>
  );
}



// The wide detail sheet's size. The media pager inside it pages by this width,
// not the window's — sized by the window, each picture overflowed the sheet
// and sat pushed to the right with its far edge cut off.
function wideSheetSize(windowWidth: number, windowHeight: number) {
  return { width: Math.min(1120, windowWidth - 120), height: Math.min(940, windowHeight - 72) };
}

function wrapMediaIndex(index: number, itemCount: number) {
  if (itemCount <= 0) return 0;
  return ((index % itemCount) + itemCount) % itemCount;
}

export function CommunityPostDetailModal({ post: seedPost, visible, onClose, onEditPost, origin }: Props) {
  // A browser window reads the detail as a sheet over the wall it came from;
  // a phone reads it as the next screen. Same breakpoint as the tab rail.
  const { width: detailWindowWidth } = useWindowDimensions();
  const wideDetail = detailWindowWidth >= WIDE_LAYOUT_MIN_WIDTH;
  // Tapping a related post swaps the displayed post in place — pushing a
  // route would land underneath this native Modal (see openAuthorProfile).
  // The stack lets hardware back walk the chain before closing the modal.
  const [postStack, setPostStack] = useState<CommunityPost[]>([]);
  const activeSeed = postStack.length > 0 ? postStack[postStack.length - 1] : seedPost;
  const { t, langCode } = useLanguage();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { width: viewportWidth, height: viewportHeight } = wideDetail
    ? wideSheetSize(windowWidth, windowHeight)
    : { width: windowWidth, height: windowHeight };
  // Sized from the first picture once it loads. Event posters are mostly
  // words, and a fixed frame cut them off at both edges.
  const [measuredMediaHeight, setMeasuredMediaHeight] = useState<number | null>(null);
  // A URL the device could not turn into a picture: a dead hotlink, or a
  // format no decoder here handles. The slot shows the post's own drawn cover
  // instead of the grey rectangle it used to hold forever (D-190).
  const [unrenderable, setUnrenderable] = useState<ReadonlySet<string>>(new Set());
  const user = useAuthStore((state) => state.user);
  const qc = useQueryClient();
  const { mutate: trackCommunityEvents } = useTrackCommunityEvents();
  const hidePost = useHidePost();
  const helpful = useMarkCommunityHelpful();
  const unhelpful = useUnmarkCommunityHelpful();
  const savePost = useSaveCommunityPost();
  const unsavePost = useUnsaveCommunityPost();
  const deletePost = useDeleteCommunityPost();
  const updateVisibility = useUpdatePostVisibility();
  const recordView = useRecordPostView();
  const addAction = useAddActionToOdysseys();
  const createComment = useCreateCommunityComment(activeSeed?.id ?? '');
  const postDetail = useCommunityPost(activeSeed?.id ?? null, visible && Boolean(activeSeed?.id));
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [lightboxVisible, setLightboxVisible] = useState(false);
  const [privacySheetVisible, setPrivacySheetVisible] = useState(false);
  const [composerVisible, setComposerVisible] = useState(false);
  const [replyTo, setReplyTo] = useState<{ commentId: string; userId: string; userName: string } | null>(
    null,
  );
  const [editTarget, setEditTarget] = useState<{ commentId: string; initialBody: string } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [reportSheetVisible, setReportSheetVisible] = useState(false);
  const [moreActionsVisible, setMoreActionsVisible] = useState(false);
  const [shareSheetVisible, setShareSheetVisible] = useState(false);
  const [videoPlayerUrl, setVideoPlayerUrl] = useState<string | null>(null);
  // Lives here, with the others, because everything below the `if (!post)`
  // return is only reached on some renders. Declared down beside the sheet it
  // feeds, it was the forty-first hook on renders that had a post and absent on
  // renders that did not -- which is the crash, reported as a hooks-count
  // mismatch and shipped twice while being read as a payload problem.
  const [planTarget, setPlanTarget] = useState<string | null>(null);
  const followUser = useFollowUser();
  const unfollowUser = useUnfollowUser();
  const editComment = useEditComment(activeSeed?.id ?? '');
  const scrollViewRef = useRef<ScrollView>(null);
  const storyShotRef = useRef<ViewShot>(null);
  const mediaScrollRef = useRef<ScrollView>(null);
  const commentsSectionYRef = useRef(0);
  const scrollX = useRef(new Animated.Value(0)).current;

  // Everything from here to the last useEffect is derived state computed
  // BETWEEN hooks, and that is what makes it dangerous out of proportion to
  // its size. A TypeError anywhere in this block aborts the render after ~33
  // hooks have run and before the remaining 7, so React's next render of the
  // same fiber reports "Rendered more hooks than during the previous render"
  // — and that message is what reaches the error boundary, the crash reporter
  // and the user, while the actual TypeError is thrown away. A production
  // crash on 2026-08-31 arrived looking exactly like a hooks-rules violation
  // and was not one.
  //
  // So every read of `post` here is optional all the way down, even where the
  // type says it cannot be missing: the cost of a guard is nothing, and the
  // cost of being wrong is the whole Plaza screen replaced by a stack trace.
  const post = useMemo(() => withSeedFeedContext(postDetail.data, activeSeed), [postDetail.data, activeSeed]);
  const postId = post?.id ?? null;
  const locationEntries = post ? getLocationEntries(post) : [];
  const primarySourceUrl = locationEntries[0]?.sourceUrl ?? post?.source_url ?? null;
  const sourceHost = getSourceHost(primarySourceUrl);
  const postDate = formatDate(post?.created_at, langCode);
  const displayPostCity = formatDisplayLocation(post?.city);
  const displayAuthorCity = formatDisplayLocation(post?.author?.city);
  const displayHeaderCity = displayPostCity ?? displayAuthorCity;
  const detailKey = post ? `${post.id}:${post.feed_context?.feed_request_id ?? 'standalone'}` : null;
  // Related-opened posts attribute their open/dwell to the rail, not the feed.
  const originSurface = postStack.length > 0 ? ('plaza_related' as const) : ('plaza_detail' as const);
  const mediaItemCount = post?.media_items?.length ?? 0;
  // Without the token (stale cache from an older API) the link still opens the
  // app / store landing — it just falls back to the generic chat preview (D-040).
  const postShareUrl = post
    ? `https://postervia.app/p/${post.id}${post.share_token ? `?s=${post.share_token}` : ''}`
    : '';
  const hasMediaPager = mediaItemCount > 1;
  const canEditPost = Boolean(user?.id && post?.author?.id === user.id);

  // Tap the avatar or name in the header -> that person's profile. The close
  // has to come first: this screen is a react-native Modal, which is its own
  // native window sitting above the navigator, so pushing without closing
  // navigates underneath it and looks to the reader like the tap did nothing.
  const openAuthorProfile = () => {
    if (!post) return;
    const target = canEditPost ? '/(tabs)/profile' : `/users/${post.author.id}`;
    onClose();
    router.push(target as never);
  };
  const blockUser = useBlockUser();

  useEffect(() => {
    if (!visible) {
      setActiveMediaIndex(0);
      setLightboxVisible(false);
      setPostStack([]);
      scrollX.setValue(0);
      mediaScrollRef.current?.scrollTo({ x: 0, animated: false });
    }
  }, [scrollX, visible]);

  // Host opened a different post while we were deep in a related chain.
  const seedIdRef = useRef<string | null>(seedPost?.id ?? null);
  useEffect(() => {
    if (seedIdRef.current !== (seedPost?.id ?? null)) {
      seedIdRef.current = seedPost?.id ?? null;
      setPostStack([]);
    }
  }, [seedPost?.id]);

  useEffect(() => {
    setActiveMediaIndex(0);
    scrollX.setValue(0);
    mediaScrollRef.current?.scrollTo({ x: 0, animated: false });
    // A swapped-in post must not inherit the previous post's scroll offset or
    // measured media height — it would open mid-page with the wrong frame.
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    setMeasuredMediaHeight(null);
    setUnrenderable(new Set());
  }, [detailKey, scrollX]);

  const recordViewMutate = recordView.mutate;
  useEffect(() => {
    if (!visible || !postId) return;
    recordViewMutate(postId);
  }, [visible, postId, recordViewMutate]);


  const { markDownstreamSignal } = useDetailDwellTracking({
    visible,
    detailKey,
    postId,
    surface: originSurface,
    feedContext: post?.feed_context,
    contentContext: post?.content_context,
    track: trackCommunityEvents,
  });
  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (lightboxVisible) {
        setLightboxVisible(false);
        return true;
      }
      if (composerVisible) {
        setComposerVisible(false);
        setReplyTo(null);
        setEditTarget(null);
        return true;
      }
      if (privacySheetVisible) {
        setPrivacySheetVisible(false);
        return true;
      }
      if (reportSheetVisible) {
        setReportSheetVisible(false);
        return true;
      }
      if (moreActionsVisible) {
        setMoreActionsVisible(false);
        return true;
      }
      if (postStack.length > 0) {
        setPostStack((prev) => prev.slice(0, -1));
        return true;
      }
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [composerVisible, lightboxVisible, moreActionsVisible, onClose, postStack.length, privacySheetVisible, reportSheetVisible, visible]);

  if (!post) {
    return null;
  }

  const mediaHeight =
    measuredMediaHeight ??
    detailMediaHeightFor(post.media_items?.[0], viewportWidth, viewportHeight) ??
    Math.min(Math.round(viewportWidth * 1.02), 440);
  // The cover is square and draws at width: '100%', so it needs a box that is
  // square and fits the media strip; handed the full width on a wide screen it
  // is clipped to a corner of blank paper.
  const coverFallbackSize = Math.min(viewportWidth, mediaHeight, 420);
  const dotSlot = 14;
  const inactiveDotSize = 6;
  const activeDotSize = 8;
  const dotTrackWidth = Math.max(post.media_items.length * dotSlot, activeDotSize);
  const activeDotTranslateX = hasMediaPager
    ? scrollX.interpolate({
        inputRange: post.media_items.map((_, index) => index * viewportWidth),
        outputRange: post.media_items.map(
          (_, index) => index * dotSlot + (dotSlot - activeDotSize) / 2,
        ),
        extrapolate: 'clamp',
      })
    : 0;

  const scrollToComments = () => {
    scrollViewRef.current?.scrollTo({
      y: Math.max(commentsSectionYRef.current - 16, 0),
      animated: true,
    });
  };

  const handleEditPost = () => {
    if (onEditPost) {
      onEditPost(post);
      return;
    }
    // Opened from Profile, a user page, search or a shared link: no composer
    // here, it lives on the Plaza tab. Hand the post over and go there; close
    // first for the same reason as openAuthorProfile.
    usePlazaComposeIntentStore.getState().setIntent({ kind: 'edit', post });
    onClose();
    router.navigate('/(tabs)/plaza');
  };

  const handleDeletePost = () => {
    if (!post || deletePost.isPending) return;
    Alert.alert(
      t.plaza.delete_confirm_title,
      t.plaza.delete_confirm_body,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.plaza.delete_confirm_action,
          style: 'destructive',
          onPress: () => {
            deletePost.mutate(post.id, {
              onSuccess: () => {
                onClose();
              },
              onError: () => {
                Alert.alert(t.common.error, t.plaza.delete_failed);
              },
            });
          },
        },
      ],
    );
  };

  const removePostFromFeedCache = (postId: string) => {
    qc.setQueriesData<InfiniteData<CommunityFeedPage>>(
      { queryKey: ['community', 'feed'] },
      (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items.filter((item) => item.id !== postId),
          })),
        };
      },
    );
  };

  const handleHidePost = () => {
    if (!post) return;
    Alert.alert(
      t.plaza.hide_post,
      t.plaza.hide_post_confirm_body,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.plaza.hide_post,
          style: 'destructive',
          onPress: () => {
            // Real per-user hard filter — the row in user_hidden_posts keeps the
            // post out of this user's feed permanently across refresh / restart.
            hidePost.mutate(post.id);
            // Recommendation signal kept (feeds ranker / author trust score).
            trackCommunityEvents([
              {
                event_name: 'plaza_hide_post',
                session_id: getCommunitySessionId(),
                surface: 'plaza_detail',
                post_id: post.id,
                feed_context: post.feed_context ?? undefined,
                content_context: post.content_context ?? undefined,
              },
            ]);
            removePostFromFeedCache(post.id);
            onClose();
          },
        },
      ],
    );
  };

  const handleReportPost = () => {
    if (!post) return;
    trackCommunityEvents([
      {
        event_name: 'plaza_report_post',
        session_id: getCommunitySessionId(),
        surface: 'plaza_detail',
        post_id: post.id,
        feed_context: post.feed_context ?? undefined,
        content_context: post.content_context ?? undefined,
      },
    ]);
    setReportSheetVisible(true);
  };

  const handleBlockAuthor = () => {
    if (!post) return;
    Alert.alert(t.chat.block_confirm_title, t.chat.block_confirm_message, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.chat.menu_block,
        style: 'destructive',
        onPress: () =>
          blockUser.mutate(
            { userId: post.author.id },
            {
              onSuccess: () => {
                // Instant removal from this viewer's feed (Apple 1.2); block also
                // writes an audit_log so the developer is notified.
                removePostFromFeedCache(post.id);
                onClose();
                Alert.alert(t.chat.blocked_toast);
              },
              onError: () => Alert.alert(t.common.error),
            },
          ),
      },
    ]);
  };

  const handleOpenMoreActions = () => {
    if (!post) return;
    setMoreActionsVisible(true);
  };

  const handleOpenSource = (
    targetUrl?: string | null,
    entryPoint: 'location_badge' | 'source_chip' = 'source_chip',
    fallbackQuery?: string | null,
  ) => {
    const rawUrl = targetUrl ?? primarySourceUrl;
    const finalUrl = normalizeMapUrl(rawUrl, fallbackQuery);
    const resolvedHost = getSourceHost(finalUrl);
    if (!finalUrl || !resolvedHost) {
      return;
    }
    trackCommunityEvents([
      {
        event_name: 'plaza_open_source_link',
        session_id: getCommunitySessionId(),
        surface: 'plaza_detail',
        post_id: post.id,
        feed_context: post.feed_context ?? undefined,
        content_context: post.content_context ?? undefined,
        metadata_json: { source_host: resolvedHost, entry_point: entryPoint },
      },
    ]);
    void openExternalUrl(finalUrl);
  };

  const captureShareCard = async () => (await storyShotRef.current?.capture?.()) ?? null;

  const handleAddLocationToTasks = (actionCandidateId: string) => {
    // D-083: ask when they plan to go before saving. Both sheet buttons end
    // in the same mutation; only the date differs.
    setPlanTarget(actionCandidateId);
  };

  const submitAddToTasks = (actionCandidateId: string, plannedAt: Date | null) => {
    setPlanTarget(null);
    addAction.mutate({ actionId: actionCandidateId, plannedAt }, {
      onSuccess: () => {
        markDownstreamSignal();
        showToast(t.plaza.add_to_odyssey_success, 2000);
      },
      onError: (err) => {
        const errBody = (err as { response?: { data?: { error?: { message?: string; code?: string } }; status?: number } })?.response;
        const code = errBody?.data?.error?.code;
        if (code === 'odyssey.already_active') {
          setToast({ id: Date.now(), tone: 'info', text: t.plaza.add_to_odyssey_already_active, durationMs: 2200 });
          return;
        }
        if (code === 'post.cancelled') {
          // D-171: cancelled after this view was loaded; refetch so the
          // banner shows, and say why instead of a bare error.
          void qc.invalidateQueries({ queryKey: ['community'] });
          Alert.alert(t.plaza.info_tag_cancelled, t.plaza.info_banner_cancelled);
          return;
        }
        const detail = errBody?.data?.error?.message ?? (err as Error)?.message ?? '';
        Alert.alert(t.common.error, detail || t.plaza.add_to_tasks_failed);
      },
    });
  };

  const showToast = (text: string, durationMs?: number) => {
    setToast({ id: Date.now(), tone: 'success', text, durationMs });
  };

  const openCommentComposer = () => {
    setReplyTo(null);
    setComposerVisible(true);
  };

  const handleReplyToComment = (comment: CommunityComment) => {
    setEditTarget(null);
    setReplyTo({
      commentId: comment.parent_comment_id ?? comment.id,
      userId: comment.author.id,
      userName: comment.author.display_name,
    });
    setComposerVisible(true);
  };

  const handleEditComment = (comment: CommunityComment) => {
    setReplyTo(null);
    setEditTarget({ commentId: comment.id, initialBody: comment.body });
    setComposerVisible(true);
  };

  const commentErrorMessage = (err: unknown, scope: 'create' | 'edit'): string => {
    const errBody = (err as { response?: { data?: { error?: { code?: string; message?: string } }; status?: number } })?.response;
    const status = errBody?.status;
    const code = errBody?.data?.error?.code;
    const detail = errBody?.data?.error?.message;
    console.log(`[comment.${scope}] error`, { status, code, detail, raw: err });
    if (code === 'comment.moderation_rejected') return t.plaza.moderation_rejected_comment;
    if (status === undefined) return t.common.network_error;
    if (status >= 500) return t.common.server_error;
    return t.common.error;
  };

  const handleComposerEditSubmit = (input: { commentId: string; body: string }) => {
    editComment.mutate(input, {
      onSuccess: () => {
        setComposerVisible(false);
        setEditTarget(null);
        showToast(t.comments.comment_updated, 1800);
      },
      onError: (err) => Alert.alert(t.common.error, commentErrorMessage(err, 'edit')),
    });
  };

  const handleComposerSubmit = (input: CommentComposerInput) => {
    // MS-16: the mutation inserts an optimistic placeholder synchronously
    // (see useCreateCommunityComment), so close the composer and give
    // feedback right away instead of waiting on the network round-trip —
    // a flaky connection shouldn't hold the composer hostage. onError below
    // rolls the placeholder back and surfaces the failure.
    const isReply = Boolean(input.parent_comment_id);
    markDownstreamSignal();
    setComposerVisible(false);
    setReplyTo(null);
    showToast(
      isReply ? t.comments.reply_posted : t.comments.comment_published,
      isReply ? 2000 : 3500,
    );
    if (!isReply) {
      // Scroll into the comments section so the user sees their (optimistic) post.
      setTimeout(() => scrollToComments(), 80);
    }
    createComment.mutate(input, {
      onError: (err) => Alert.alert(t.common.error, commentErrorMessage(err, 'create')),
    });
  };

  // Optimistic updates flip post.author.viewer_is_following in cache the moment
  // the tap fires, so we branch on the cached flag without waiting on the
  // in-flight request.
  const handleToggleFollow = () => {
    if (!post) return;
    if (post.author.id === user?.id) return; // can't follow self
    if (post.author.viewer_is_following) {
      unfollowUser.mutate(post.author.id);
    } else {
      followUser.mutate(post.author.id);
    }
  };

  const handleMediaMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!hasMediaPager) {
      return;
    }
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / viewportWidth);
    const clampedIndex = Math.max(0, Math.min(post.media_items.length - 1, nextIndex));
    setActiveMediaIndex(clampedIndex);
  };

  const goToMediaIndex = (index: number) => {
    if (!hasMediaPager) {
      return;
    }
    const nextIndex = wrapMediaIndex(index, mediaItemCount);
    const nextOffset = nextIndex * viewportWidth;
    setActiveMediaIndex(nextIndex);
    scrollX.setValue(nextOffset);
    mediaScrollRef.current?.scrollTo({ x: nextOffset, animated: true });
  };

  const currentAvatarUrl = resolveMediaUrl(user?.avatar_url);
  const postActions: ActionSheetAction[] = [
    { label: t.common.share, icon: 'share-social-outline', onPress: () => setShareSheetVisible(true) },
  ];

  if (canEditPost) {
    postActions.push(
      { label: t.plaza.notes_action_edit, icon: 'create-outline', onPress: handleEditPost },
      {
        label: t.plaza.notes_action_privacy,
        icon: post.visibility === 'private' ? 'lock-closed-outline' : 'lock-open-outline',
        onPress: () => setPrivacySheetVisible(true),
      },
      {
        label: t.plaza.notes_action_delete,
        icon: 'trash-outline',
        destructive: true,
        onPress: handleDeletePost,
      },
    );
  }

  // Hide / report / block are actions taken against *someone else's* content.
  // They never apply to your own post — for that you have edit / privacy /
  // delete above. Reporting your own post is meaningless, so guard the whole
  // set behind !canEditPost.
  if (!canEditPost) {
    postActions.push(
      { label: t.plaza.hide_post, icon: 'eye-off-outline', onPress: handleHidePost },
      { label: t.plaza.report_post, icon: 'flag-outline', destructive: true, onPress: handleReportPost },
      {
        label: t.chat.menu_block,
        icon: 'person-remove-outline',
        destructive: true,
        onPress: handleBlockAuthor,
      },
    );
  }

  return (
    <Modal
      visible={visible}
      transparent={wideDetail}
      // The wide frame runs its own 220ms grow-from-the-card; letting the
      // platform slide the window as well would play two animations at once.
      animationType={wideDetail ? 'none' : 'slide'}
      presentationStyle={wideDetail ? undefined : 'fullScreen'}
      onRequestClose={onClose}
    >
      <DetailFrame wide={wideDetail} origin={origin} visible={visible} onClose={onClose}>
      {/* IOS-LOGIN-111: iOS Modal context doesn't propagate safe-area insets
          to SafeAreaView reliably; use outer insets directly. */}
      <View style={{ flex: 1, paddingTop: wideDetail ? 8 : insets.top, backgroundColor: '#FFF8F1' }}>
        <View className="px-4 pb-3 pt-2" style={{ borderBottomWidth: 1, borderBottomColor: 'rgba(98,57,40,0.06)' }}>
          <View className="flex-row items-center">
            <Pressable onPress={() => (postStack.length > 0 ? setPostStack((prev) => prev.slice(0, -1)) : onClose())} className="mr-3">
              <Ionicons name="chevron-back" size={26} color="#111111" />
            </Pressable>

            <View className="flex-1 flex-row items-center">
              <Pressable
                onPress={openAuthorProfile}
                hitSlop={4}
                testID="plaza.detail.author"
                className="flex-1 flex-row items-center"
              >
                <PrivacyMask>
                  <Avatar name={post.author.display_name} avatarUrl={post.author.avatar_url} size={34} />
                </PrivacyMask>
                <View className="ml-3 flex-1">
                  <View className="flex-row items-center">
                    <PrivateText numberOfLines={1} className="shrink text-[15px] font-semibold text-black">
                      {post.author.display_name}
                    </PrivateText>
                    {post.author.is_verified ? <VerifiedBadge /> : null}
                    {isOfficialAuthor(post.author) ? <OfficialChip size="md" /> : null}
                    {post.author.account_kind === 'merchant' ? <ShopChip size="md" /> : null}
                  </View>
                  {displayHeaderCity ? (
                    <Text numberOfLines={1} className="mt-0.5 text-[12px] text-neutral-400">
                      {displayHeaderCity}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
              {!canEditPost ? (
                <Pressable
                  onPress={handleToggleFollow}
                  className="ml-2 rounded-full px-3 py-1.5"
                  style={{
                    backgroundColor: post.author.viewer_is_following ? '#F5F5F7' : '#F67673',
                  }}
                >
                  <Text
                    className="text-[12px] font-semibold"
                    style={{
                      color: post.author.viewer_is_following ? '#6B7280' : '#FFFFFF',
                    }}
                  >
                    {post.author.viewer_is_following ? t.comments.following : t.comments.follow}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <View className="ml-2 flex-row items-center">
              <View className="rounded-full bg-[#FFE8DA] px-3 py-1.5">
                <Text className="text-[11px] font-bold text-[#F67673]">
                  {t.plaza[`type_${post.post_type}`]}
                </Text>
              </View>
              <Pressable
                onPress={handleOpenMoreActions}
                hitSlop={8}
                className="ml-2 h-10 w-10 items-center justify-center rounded-full bg-white"
                style={{ borderWidth: 1, borderColor: 'rgba(17,17,17,0.06)' }}
              >
                <Ionicons name="ellipsis-horizontal" size={22} color="#111111" />
              </Pressable>
            </View>
          </View>
        </View>

        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}
        >
          <ScrollView
            ref={scrollViewRef}
            className="flex-1"
            contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 168, 220) }}
            collapsable={false}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            <PostUpdateBanner post={post} />
            {post.media_items.length > 0 ? (
              <View>
                <View style={{ width: viewportWidth, height: mediaHeight }} className="bg-[#F4F1EA]">
                  <Animated.ScrollView
                    ref={mediaScrollRef}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    bounces={false}
                    decelerationRate="fast"
                    onScroll={Animated.event(
                      [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                      { useNativeDriver: true },
                    )}
                    scrollEventThrottle={16}
                    onMomentumScrollEnd={handleMediaMomentumEnd}
                  >
                    {post.media_items.map((media, index) => {
                      const isVideo = isVideoMedia(media);
                      const broken = unrenderable.has(media.media_url);
                      return (
                        <Pressable
                          key={media.id ?? `${media.media_url}-${index}`}
                          onPress={() => {
                            // Nothing to enlarge, and the viewer would be grey.
                            if (broken) return;
                            if (isVideo) {
                              // §6.5: video URLs never fall back to the proxy;
                              // a broken public base means no playback.
                              const direct = resolveMediaUrl(media.media_url, { kind: 'video' });
                              if (direct) {
                                setVideoPlayerUrl(direct);
                              }
                              return;
                            }
                            setLightboxVisible(true);
                          }}
                          style={{ width: viewportWidth, height: mediaHeight }}
                          testID={isVideo ? 'post.detail.video' : undefined}
                        >
                          {broken ? (
                            <View
                              style={{
                                width: viewportWidth,
                                height: mediaHeight,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                              testID="post.detail.cover-fallback"
                            >
                              <View style={{ width: coverFallbackSize }}>
                                <PostCover post={post} width={coverFallbackSize} />
                              </View>
                            </View>
                          ) : (
                            <Image
                              source={
                                resolveMediaUrl(isVideo ? media.thumb_url ?? media.media_url : media.media_url) ??
                                media.media_url
                              }
                              contentFit={isVideo ? 'cover' : 'contain'}
                              transition={120}
                              onError={() =>
                                setUnrenderable((prev) => new Set(prev).add(media.media_url))
                              }
                              onLoad={(event) => {
                                if (isVideo || index !== 0) {
                                  return;
                                }
                                const size = event?.source;
                                setMeasuredMediaHeight(
                                  size
                                    ? detailMediaHeight(size.width, size.height, viewportWidth, viewportHeight)
                                    : null,
                                );
                              }}
                              style={{ width: viewportWidth, height: mediaHeight, backgroundColor: isVideo ? '#101010' : undefined }}
                            />
                          )}
                          {isVideo && !broken ? (
                            <View
                              pointerEvents="none"
                              style={{
                                position: 'absolute',
                                left: 0,
                                right: 0,
                                top: 0,
                                bottom: 0,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <View
                                style={{
                                  width: 64,
                                  height: 64,
                                  borderRadius: 32,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  backgroundColor: 'rgba(0,0,0,0.38)',
                                }}
                              >
                                <Ionicons name="play" size={32} color="rgba(255,255,255,0.95)" />
                              </View>
                            </View>
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </Animated.ScrollView>

                  {hasMediaPager ? (
                    <View
                      className="absolute right-4 top-4 rounded-full px-3 py-1.5"
                      style={{ backgroundColor: 'rgba(17, 17, 17, 0.72)' }}
                    >
                      <Text className="text-[14px] font-semibold text-white">
                        {activeMediaIndex + 1}/{post.media_items.length}
                      </Text>
                    </View>
                  ) : null}

                  {hasMediaPager ? (
                    <>
                      <Pressable
                        accessibilityRole="button"
                        hitSlop={8}
                        onPress={() => goToMediaIndex(activeMediaIndex - 1)}
                        className="absolute items-center justify-center rounded-full"
                        style={{
                          left: 14,
                          top: mediaHeight / 2 - 22,
                          width: 44,
                          height: 44,
                          backgroundColor: 'rgba(17, 17, 17, 0.48)',
                          borderWidth: 1,
                          borderColor: 'rgba(255, 255, 255, 0.28)',
                        }}
                      >
                        <Ionicons name="chevron-back" size={25} color="#FFFFFF" />
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        hitSlop={8}
                        onPress={() => goToMediaIndex(activeMediaIndex + 1)}
                        className="absolute items-center justify-center rounded-full"
                        style={{
                          right: 14,
                          top: mediaHeight / 2 - 22,
                          width: 44,
                          height: 44,
                          backgroundColor: 'rgba(17, 17, 17, 0.48)',
                          borderWidth: 1,
                          borderColor: 'rgba(255, 255, 255, 0.28)',
                        }}
                      >
                        <Ionicons name="chevron-forward" size={25} color="#FFFFFF" />
                      </Pressable>
                    </>
                  ) : null}
                </View>

                {hasMediaPager ? (
                  <View className="items-center bg-white pb-3 pt-3">
                    <View
                      className="relative"
                      style={{ width: dotTrackWidth, height: activeDotSize }}
                    >
                      {post.media_items.map((media, index) => (
                        <View
                          key={media.id ?? `dot-${index}`}
                          className="absolute rounded-full"
                          style={{
                            left: index * dotSlot + (dotSlot - inactiveDotSize) / 2,
                            top: (activeDotSize - inactiveDotSize) / 2,
                            width: inactiveDotSize,
                            height: inactiveDotSize,
                            backgroundColor: '#D1D5DB',
                          }}
                        />
                      ))}

                      <Animated.View
                        className="absolute rounded-full"
                        style={{
                          left: 0,
                          top: 0,
                          width: activeDotSize,
                          height: activeDotSize,
                          backgroundColor: '#4F64FF',
                          transform: [{ translateX: activeDotTranslateX }],
                        }}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            ) : (
              // No picture: the post's own words, drawn. Same slot, same
              // vertical budget as a photo post -- which is the whole argument
              // D-135 made for giving a text post a cover at all.
              <PostCoverPager post={post} maxWidth={viewportWidth - 40} />
            )}

            <View className="px-5 pb-6 pt-5">
              <TranslatedText
                originalText={post.title}
                translatedText={post.translated_title}
                sourceLanguage={post.title_source_language ?? post.source_language}
                textClassName="text-[21px] font-bold leading-8 text-black"
              />

              {post.event_starts_at ? (
                <View
                  className="mt-3 flex-row items-center self-start rounded-full px-3 py-1.5"
                  style={{ backgroundColor: '#FFE8DA' }}
                >
                  <Ionicons name="calendar-outline" size={14} color="#F47C7C" />
                  <Text className="ml-2 text-[13px] font-bold" style={{ color: '#C81E3A' }}>
                    {formatEventTime(post.event_starts_at, post.event_ends_at ?? null, langCode)}
                  </Text>
                </View>
              ) : null}

              <TranslatedText
                originalText={post.body}
                translatedText={post.translated_body}
                sourceLanguage={post.body_source_language ?? post.source_language}
                textClassName="mt-4 text-[16px] leading-8 text-neutral-800"
                linkify
              />

              {post.products && post.products.length > 0 ? (
                <View className="mt-4">
                  <PostProductCards products={post.products} title={t.merchant.products_in_post} />
                </View>
              ) : null}

              {post.extracted_summary ? (
                <View className="mt-5 rounded-[20px] bg-[#FFF6F7] px-4 py-3">
                  <TranslatedText
                    originalText={post.extracted_summary}
                    translatedText={post.translated_extracted_summary}
                    sourceLanguage={
                      post.extracted_summary_source_language ?? post.source_language
                    }
                    textStyle={{ color: '#C81E3A', fontSize: 13, fontWeight: '600', lineHeight: 18 }}
                  />
                </View>
              ) : null}

              {locationEntries.length > 0 ? (
                <View className="mt-5 gap-3">
                  {locationEntries.map((entry) => {
                    const displayLocationLabel = formatDisplayLocation(entry.label) ?? entry.label;
                    const displayLocationMeta = formatDisplayLocation(entry.meta) ?? entry.meta;
                    const addingThis =
                      Boolean(entry.actionCandidateId) &&
                      addAction.isPending &&
                      addAction.variables === entry.actionCandidateId;

                    return (
                      <View
                        key={entry.key}
                        className="rounded-[20px] border border-neutral-200 bg-white px-4 py-3"
                      >
                        <Pressable
                          className="flex-row items-center"
                          disabled={!entry.sourceUrl}
                          onPress={() => handleOpenSource(entry.sourceUrl, 'location_badge', entry.label)}
                        >
                          <View
                            className="mr-3 items-center justify-center rounded-full"
                            style={{ width: 36, height: 36, backgroundColor: '#FFF1F3' }}
                          >
                            <Ionicons name="location-outline" size={18} color="#F47C7C" />
                          </View>

                          <View className="flex-1">
                            <Text numberOfLines={1} className="text-[15px] font-semibold text-black">
                              {displayLocationLabel}
                            </Text>
                            {displayLocationMeta ? (
                              <Text numberOfLines={1} className="mt-0.5 text-[12px] text-neutral-500">
                                {displayLocationMeta}
                              </Text>
                            ) : null}
                          </View>

                          {entry.sourceUrl ? (
                            <Ionicons name="chevron-forward" size={18} color="#B0B0B0" />
                          ) : null}
                        </Pressable>

                        {entry.actionCandidateId && post.info_update_kind !== 'cancelled' ? (
                          <View className="mt-3 border-t border-neutral-100 pt-3">
                            <Pressable
                              className="self-start rounded-full bg-[#F67673] px-4 py-2.5"
                              disabled={addAction.isPending}
                              onPress={() => handleAddLocationToTasks(entry.actionCandidateId!)}
                            >
                              {addingThis ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                              ) : (
                                <Text className="text-sm font-semibold text-white">
                                  {t.plaza.add_to_tasks}
                                </Text>
                              )}
                            </Pressable>
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : sourceHost && primarySourceUrl ? (
                <Pressable
                  className="mt-5 self-start rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2.5"
                  onPress={() => handleOpenSource(primarySourceUrl, 'source_chip')}
                >
                  <View className="flex-row items-center">
                    <Ionicons name="globe-outline" size={14} color="#6B7280" />
                    <Text className="ml-2 text-[12px] font-medium text-neutral-700">{sourceHost}</Text>
                  </View>
                </Pressable>
              ) : null}

              <View className="mt-4 flex-row flex-wrap items-center">
                {postDate ? <Text className="text-[12px] text-neutral-400">{postDate}</Text> : null}
                {postDate && post.city ? <Text className="px-1 text-[12px] text-neutral-300">·</Text> : null}
                {displayPostCity ? <Text className="text-[12px] text-neutral-400">{displayPostCity}</Text> : null}
              </View>


              <View
                className="mt-8 border-t border-neutral-100 pt-6"
                onLayout={(event) => {
                  commentsSectionYRef.current = event.nativeEvent.layout.y;
                }}
              >
                <View className="mb-5 flex-row items-center justify-between">
                  <Text className="text-[18px] font-semibold text-black">
                    {post.comment_count.toLocaleString(langCode)} {t.plaza.comments}
                  </Text>
                </View>

                <CommunityPostComments
                  post={post}
                  onReplyToComment={handleReplyToComment}
                  onEditComment={handleEditComment}
                />
              </View>

              <RelatedPostsSection
                postId={postId}
                enabled={visible}
                onOpenPost={(next) => setPostStack((prev) => [...prev, next])}
              />
            </View>
          </ScrollView>

          <View className="border-t border-neutral-200 bg-white px-4 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
            <View className="mb-3 flex-row items-center gap-3">
              <PrivacyMask>
                <Avatar
                  name={user?.display_name ?? 'N'}
                  avatarUrl={currentAvatarUrl ?? user?.avatar_url}
                  size={34}
                />
              </PrivacyMask>

              <Pressable
                // A guest is asked to sign in, then the composer opens (D-151).
                onPress={() => requireSignIn(openCommentComposer)}
                className="flex-1 flex-row items-center rounded-full bg-[#F5F5F7] px-4 py-3"
              >
                <Text className="flex-1 text-[14px] text-[#9CA3AF]">{t.comments.say_something}</Text>
                <Ionicons name="happy-outline" size={20} color="#9CA3AF" />
              </Pressable>
            </View>

            <View className="flex-row items-center justify-around">
              <Pressable
                className="flex-row items-center py-2"
                onPress={() =>
                  requireSignIn(() => {
                    if (post.viewer_marked_helpful) {
                      unhelpful.mutate(post.id);
                    } else {
                      markDownstreamSignal();
                      helpful.mutate(post.id);
                    }
                  })
                }
              >
                <Ionicons
                  name={post.viewer_marked_helpful ? 'heart' : 'heart-outline'}
                  size={22}
                  color={post.viewer_marked_helpful ? '#F67673' : '#111111'}
                />
                <Text className="ml-2 text-[15px] font-medium text-black">{post.helpful_count}</Text>
              </Pressable>

              <Pressable
                className="flex-row items-center py-2"
                onPress={() =>
                  requireSignIn(() => {
                    if (post.viewer_saved) {
                      unsavePost.mutate(post.id);
                    } else {
                      savePost.mutate(post.id);
                    }
                  })
                }
              >
                <Ionicons
                  name={post.viewer_saved ? 'star' : 'star-outline'}
                  size={22}
                  color={post.viewer_saved ? '#F59E0B' : '#111111'}
                />
                <Text className="ml-2 text-[15px] font-medium text-black">{post.save_count}</Text>
              </Pressable>

              <Pressable className="flex-row items-center py-2" onPress={scrollToComments}>
                <Ionicons name="chatbubble-outline" size={21} color="#111111" />
                <Text className="ml-2 text-[15px] font-medium text-black">{post.comment_count}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>

      <PrivacySheet
        visible={privacySheetVisible}
        currentVisibility={post.visibility ?? 'public'}
        onClose={() => setPrivacySheetVisible(false)}
        pending={updateVisibility.isPending}
        onSelect={(next) => {
          if (next === (post.visibility ?? 'public')) {
            setPrivacySheetVisible(false);
            return;
          }
          updateVisibility.mutate(
            { postId: post.id, visibility: next },
            {
              onSuccess: () => setPrivacySheetVisible(false),
              onError: () => Alert.alert(t.common.error, t.plaza.privacy_update_failed),
            },
          );
        }}
      />

      <CommentComposerSheet
        visible={composerVisible}
        pending={createComment.isPending || editComment.isPending}
        replyTo={replyTo}
        editTarget={editTarget}
        onClose={() => {
          setComposerVisible(false);
          setReplyTo(null);
          setEditTarget(null);
        }}
        onCancelReply={() => setReplyTo(null)}
        onSubmit={handleComposerSubmit}
        onSubmitEdit={handleComposerEditSubmit}
      />

      <Toast message={toast} onDismiss={() => setToast(null)} />

      <PlanWhenSheet
        visible={planTarget !== null}
        onConfirm={(when) => planTarget && submitAddToTasks(planTarget, when)}
        onSkip={() => planTarget && submitAddToTasks(planTarget, null)}
      />

      <ReportSheet
        visible={reportSheetVisible}
        contentType="post"
        contentId={post?.id ?? null}
        onClose={() => setReportSheetVisible(false)}
      />

      <ActionSheet
        visible={moreActionsVisible}
        title={t.plaza.more_actions_title}
        onClose={() => setMoreActionsVisible(false)}
        actions={postActions}
      />

      <CommunityPostImageViewer
        visible={lightboxVisible}
        mediaUrls={post.media_items.map(
          (media) => resolveMediaUrl(media.media_url) ?? media.media_url,
        )}
        activeIndex={activeMediaIndex}
        closeLabel={t.common.back}
        previousLabel={t.plaza.previous_image}
        nextLabel={t.plaza.next_image}
        onClose={() => setLightboxVisible(false)}
        onIndexChange={goToMediaIndex}
      />

      <View style={{ position: 'absolute', top: -10000, left: 0 }} pointerEvents="none">
        {post ? (
          <ViewShot ref={storyShotRef} options={{ format: 'png', quality: 1, result: 'tmpfile' }}>
            <StoryShareCard post={post} langCode={langCode} />
          </ViewShot>
        ) : null}
      </View>

      {post ? (
        <>
        <VideoFullscreenModal
          visible={videoPlayerUrl != null}
          sourceUrl={videoPlayerUrl}
          onClose={() => setVideoPlayerUrl(null)}
          actions={{
            helpfulCount: post.helpful_count,
            viewerMarkedHelpful: post.viewer_marked_helpful,
            onToggleHelpful: () => requireSignIn(() => {
              if (post.viewer_marked_helpful) {
                unhelpful.mutate(post.id);
              } else {
                markDownstreamSignal();
                helpful.mutate(post.id);
              }
            }),
            commentCount: post.comment_count,
            onOpenComments: () => {
              // Comments live in the detail sheet below — close the player
              // and land the reader right on them.
              setVideoPlayerUrl(null);
              scrollToComments();
            },
            viewerSaved: Boolean(post.viewer_saved),
            onToggleSave: () => requireSignIn(() => {
              if (post.viewer_saved) {
                unsavePost.mutate(post.id);
              } else {
                savePost.mutate(post.id);
              }
            }),
            onShare: () => {
              setVideoPlayerUrl(null);
              setShareSheetVisible(true);
            },
          }}
        />
        <ShareSheet
          visible={shareSheetVisible}
          onClose={() => setShareSheetVisible(false)}
          capture={captureShareCard}
          linkUrl={postShareUrl}
          message={[post.title, postShareUrl].filter(Boolean).join('\n\n')}
          onCopied={() =>
            setToast({ id: Date.now(), tone: 'success', text: t.common.copied_to_clipboard, durationMs: 2500 })
          }
          onStoryLinkCopied={() =>
            setToast({ id: Date.now(), tone: 'success', text: t.plaza.share_link_copied, durationMs: 3000 })
          }
        />
        </>
      ) : null}
      </DetailFrame>
    </Modal>
  );
}

function PrivacySheet({
  visible,
  currentVisibility,
  onClose,
  onSelect,
  pending,
}: {
  visible: boolean;
  currentVisibility: 'public' | 'private';
  onClose: () => void;
  onSelect: (next: 'public' | 'private') => void;
  pending: boolean;
}) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        className="flex-1 justify-end"
        style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}
        onPress={onClose}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="rounded-t-3xl bg-white px-5 pt-4"
          style={{ paddingBottom: Math.max(insets.bottom + 16, 24) }}
        >
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-[16px] font-semibold text-black">
              {t.plaza.privacy_sheet_title}
            </Text>
            <Pressable onPress={onClose} hitSlop={8} disabled={pending}>
              <Ionicons name="close" size={22} color="#111111" />
            </Pressable>
          </View>

          <PrivacyOption
            icon="globe-outline"
            label={t.plaza.privacy_public_label}
            hint={t.plaza.privacy_public_hint}
            selected={currentVisibility === 'public'}
            disabled={pending}
            onPress={() => onSelect('public')}
          />
          <View className="h-2" />
          <PrivacyOption
            icon="lock-closed-outline"
            label={t.plaza.privacy_private_label}
            hint={t.plaza.privacy_private_hint}
            selected={currentVisibility === 'private'}
            disabled={pending}
            onPress={() => onSelect('private')}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PrivacyOption({
  icon,
  label,
  hint,
  selected,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className="flex-row items-center rounded-2xl px-4 py-3"
      style={{
        backgroundColor: selected ? '#FFF1F3' : '#F5F5F7',
        borderWidth: selected ? 1 : 0,
        borderColor: selected ? '#F67673' : 'transparent',
      }}
    >
      <View
        className="mr-3 h-10 w-10 items-center justify-center rounded-full"
        style={{ backgroundColor: selected ? '#FFFFFF' : '#FFFFFF' }}
      >
        <Ionicons name={icon} size={20} color={selected ? '#F67673' : '#111111'} />
      </View>
      <View className="flex-1">
        <Text className="text-[14px] font-semibold text-black">{label}</Text>
        <Text className="mt-0.5 text-[12px] text-neutral-500">{hint}</Text>
      </View>
      {selected ? (
        <Ionicons name="checkmark-circle" size={20} color="#F47C7C" />
      ) : (
        <View
          className="rounded-full"
          style={{ width: 18, height: 18, borderWidth: 1.5, borderColor: '#D1D5DB' }}
        />
      )}
    </Pressable>
  );
}
