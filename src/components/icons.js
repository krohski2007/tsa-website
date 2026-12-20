import { raw } from '../utils/dom.js';

/**
 * Original TSA insignia (no third-party marks). `glyph` swaps the inner emblem so
 * divisions can carry their own variant while sharing the agency silhouette.
 * Insignia art is a placeholder until the owner supplies final marks.
 */
const GLYPHS = {
  // hourglass within a dial — the agency mark
  agency: `<circle cx="50" cy="58" r="22" stroke-opacity=".55"/>
    <path d="M38 40h24l-10 18 10 18H38l10-18z"/><path d="M44 72h12" stroke-opacity=".6"/>`,
  blade: `<path d="M50 30v52M44 70h12M47 82h6M50 30l-4 8h8z"/><circle cx="50" cy="58" r="22" stroke-opacity=".45"/>`,
  eye: `<path d="M30 58q20-20 40 0q-20 20-40 0z"/><circle cx="50" cy="58" r="6"/><circle cx="50" cy="58" r="22" stroke-opacity=".45"/>`,
  ring: `<circle cx="44" cy="58" r="11"/><circle cx="56" cy="58" r="11"/><circle cx="50" cy="58" r="22" stroke-opacity=".45"/>`,
  star: `<path d="M50 36l5 17 17 5-17 5-5 17-5-17-17-5 17-5z"/><circle cx="50" cy="58" r="22" stroke-opacity=".45"/>`,
  tide: `<path d="M32 54q6-6 12 0t12 0 12 0M32 64q6-6 12 0t12 0 12 0"/><circle cx="50" cy="58" r="22" stroke-opacity=".45"/>`,
};

export function insignia({ glyph = 'agency', title = 'TSA insignia', cls = '', strokeWidth = 1.6, wings = true } = {}) {
  return raw(`<svg class="${cls}" viewBox="0 0 100 112" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round" role="img" aria-label="${title}">
    <path d="M50 2l3 5-3 5-3-5z" fill="currentColor"/>
    <path d="M50 12v6"/>
    <path d="M50 18l30 12-3 34c-3 20-14 33-27 42-13-9-24-22-27-42l-3-34z"/>
    <path d="M50 24l24 10-2.5 29c-2.5 16-11 27-21.5 35-10.5-8-19-19-21.5-35L26 34z" stroke-opacity=".35"/>
    ${wings ? `<path d="M20 32C10 30 4 24 2 14c6 6 12 8 18 9M20 42C9 41 3 36 0 28c6 5 13 6 20 6M21 52c-9 0-15-4-18-10" stroke-opacity=".8"/>
    <path d="M80 32c10-2 16-8 18-18-6 6-12 8-18 9M80 42c11-1 17-6 20-14-6 5-13 6-20 6M79 52c9 0 15-4 18-10" stroke-opacity=".8"/>` : ''}
    ${GLYPHS[glyph] || GLYPHS.agency}
  </svg>`);
}

const I = (d, extra = '') => raw(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" ${extra}>${d}</svg>`);

export const icons = {
  arrow: raw('<svg class="arrow" viewBox="0 0 18 10" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M0 5h17M13 1l4 4-4 4"/></svg>'),
  arrowLeft: raw('<svg class="arrow" viewBox="0 0 18 10" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M18 5H1M5 1L1 5l4 4"/></svg>'),
  close: I('<path d="M5 5l14 14M19 5L5 19"/>'),
  lock: raw('<svg class="btn__lock" viewBox="0 0 12 14" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="1" y="6" width="10" height="7" rx=".5"/><path d="M3 6V4a3 3 0 016 0v2"/></svg>'),
  search: I('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  reset: I('<path d="M4 12a8 8 0 108-8 8 8 0 00-6 2.7"/><path d="M4 4v4h4"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  minus: I('<path d="M5 12h14"/>'),
  upload: I('<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>'),
  trash: I('<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>'),
  check: I('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  edit: I('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  login: I('<path d="M10 4h8v16h-8M14 12H3M7 8l-4 4 4 4"/>'),
  toc: I('<path d="M4 6h16M4 12h10M4 18h13"/>'),
  discord: raw('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.6 5.6A16 16 0 0015.7 4.4l-.5 1a14.6 14.6 0 00-6.4 0l-.5-1a16 16 0 00-3.9 1.2C1.9 9.3 1.2 13 1.5 16.6a16.2 16.2 0 004.8 2.4l1-1.6a10.4 10.4 0 01-1.6-.8l.4-.3a11.5 11.5 0 009.8 0l.4.3a10.4 10.4 0 01-1.6.8l1 1.6a16.1 16.1 0 004.8-2.4c.4-4.2-.7-7.9-2.9-11zM8.7 14.4c-.9 0-1.7-.9-1.7-2s.7-2 1.7-2 1.7.9 1.7 2-.8 2-1.7 2zm6.6 0c-.9 0-1.7-.9-1.7-2s.7-2 1.7-2 1.7.9 1.7 2-.8 2-1.7 2z"/></svg>'),
};
