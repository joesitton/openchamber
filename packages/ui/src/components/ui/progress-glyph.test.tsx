import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { ClockPausedContext } from '@/hooks/clockPausedContext';
import { ProgressGlyph } from './progress-glyph';

const markup = (paused: boolean) => renderToStaticMarkup(
  <ClockPausedContext.Provider value={paused}><ProgressGlyph /></ClockPausedContext.Provider>,
);

test('a glyph under a paused clock holds still', () => {
  expect(markup(true)).toContain('data-paused=""');
  expect(markup(false)).not.toContain('data-paused');
});

test('the glyph draws the icon outline', () => {
  expect(markup(false)).toContain('<path d="M');
});
