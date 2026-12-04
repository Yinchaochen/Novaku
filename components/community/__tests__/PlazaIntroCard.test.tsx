import { act, fireEvent, render } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';

import { SheetShell } from '../../appUpdate/UpdateSheets';
import { SpotlightOverlay } from '../../guide/SpotlightOverlay';
import { PlazaIntroCard } from '../PlazaIntroCard';

const mockPlayer = { play: jest.fn(), pause: jest.fn(), muted: true };

jest.mock('expo-video', () => ({
  useVideoPlayer: () => mockPlayer,
  VideoView: () => null,
}));

jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  useEvent: (_player: unknown, _event: string, initial: unknown) => initial,
}));

jest.mock('../../../context/LanguageContext', () => ({
  useLanguage: () => ({
    langCode: 'en',
    t: {
      plaza_intro: new Proxy({}, { get: (_target, key) => String(key) }),
      guide: new Proxy({}, { get: (_target, key) => String(key) }),
      video: { play: 'Play', pause: 'Pause' },
    },
  }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

// Which of play / pause the card asked the player for last.
function lastAsked(): 'play' | 'pause' | null {
  const play = mockPlayer.play.mock.invocationCallOrder.at(-1) ?? 0;
  const pause = mockPlayer.pause.mock.invocationCallOrder.at(-1) ?? 0;
  if (!play && !pause) return null;
  return play > pause ? 'play' : 'pause';
}

// The answer to "does the phone ask for less motion" arrives just after mounting.
const settle = () => act(async () => {});

const card = <PlazaIntroCard width={320} active onHide={() => {}} />;

function welcome(visible: boolean) {
  return (
    <SheetShell visible={visible} title="Welcome" placement="center">
      <Text>What the Plaza is</Text>
    </SheetShell>
  );
}

beforeEach(() => {
  mockPlayer.play.mockClear();
  mockPlayer.pause.mockClear();
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
});

describe('PlazaIntroCard', () => {
  it('plays while it is on screen and nothing covers it', async () => {
    await render(card);
    await settle();
    expect(lastAsked()).toBe('play');
  });

  // 2026-12-04, a tester on an iPhone 13 mini: the video kept looping behind the
  // first-run questions and the welcome, and she could not read them.
  it('holds still behind the first-run sheet and goes on when the sheet closes', async () => {
    const view = await render(
      <>
        {card}
        {welcome(true)}
      </>,
    );
    await settle();
    expect(mockPlayer.play).not.toHaveBeenCalled();

    await view.rerender(
      <>
        {card}
        {welcome(false)}
      </>,
    );
    expect(lastAsked()).toBe('play');
  });

  it('holds still while a walkthrough is open', async () => {
    await render(
      <>
        {card}
        <SpotlightOverlay
          visible
          stepKey="compose_entry"
          measure={async () => null}
          ringRadius={12}
          stepNumber={1}
          stepCount={6}
          title="Post"
          body="Tap here"
          showBack={false}
          onBack={() => {}}
          onSkipAll={() => {}}
          onContinue={() => {}}
        />
      </>,
    );
    await settle();
    expect(mockPlayer.play).not.toHaveBeenCalled();
  });

  it('does not start by itself when the phone asks for less motion, and plays when tapped', async () => {
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
    const view = await render(card);
    await settle();
    expect(mockPlayer.play).not.toHaveBeenCalled();

    await fireEvent.press(view.getByLabelText('Play'));
    expect(lastAsked()).toBe('play');
  });

  it('stays paused once the reader pauses it, after a sheet comes and goes', async () => {
    const view = await render(
      <>
        {card}
        {welcome(false)}
      </>,
    );
    await settle();
    await fireEvent.press(view.getByLabelText('Pause'));
    expect(lastAsked()).toBe('pause');

    await view.rerender(
      <>
        {card}
        {welcome(true)}
      </>,
    );
    await view.rerender(
      <>
        {card}
        {welcome(false)}
      </>,
    );
    expect(lastAsked()).toBe('pause');
  });
});
