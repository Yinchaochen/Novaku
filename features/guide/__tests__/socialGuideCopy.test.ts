import longTail from '../../../locales/all_translations';
import en from '../../../locales/en/common.json';
import zh from '../../../locales/zh/common.json';
import de from '../../../locales/de/common.json';

// While Buddy is hidden (lib/hiddenFeatures.ts) the Social tour opens with this
// sentence instead of the one about Buddy posts, which a tester read on 2026-12-04.
type Locale = { social_guide?: Record<string, string> };

describe('the Social tour intro without Buddy', () => {
  const locales: Record<string, Locale> = { en, zh, de, ...(longTail as Record<string, Locale>) };
  const english = en.social_guide.list_intro_body_no_buddy;

  it('is written in every language and never mentions Buddy', () => {
    const wrong = Object.entries(locales)
      .filter(([code, data]) => {
        const text = data.social_guide?.list_intro_body_no_buddy;
        return !text || /buddy/i.test(text) || (code !== 'en' && text === english);
      })
      .map(([code]) => code);
    expect(wrong).toEqual([]);
  });
});
