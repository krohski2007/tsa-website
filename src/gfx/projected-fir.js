import { html } from '../utils/dom.js';
import { seed } from './seed.js';

// Cut the edges like broad marker strokes. The gaps between tiers show the projection through the ink.
const canopy = [
  'M149 78L139 110 143 108 125 132 132 130 110 154 130 148 124 157 156 146 181 155 177 146 195 149 172 124 180 127 160 102 163 111Z',
  'M140 128L116 161 120 159 95 188 106 184 87 200 123 194 113 204 150 189 187 202 183 196 218 198 197 184 206 186 174 150 176 159 154 131Z',
  'M135 173L104 203 111 201 75 230 90 226 61 248 106 241 99 251 147 234 196 247 191 241 237 249 214 229 228 234 189 203 197 205 165 170Z',
  'M134 208L88 254 94 253 54 285 75 280 40 302 96 292 88 307 150 285 209 301 205 291 262 303 225 277 242 282 193 242 207 246 162 210Z',
  'M136 251L73 310 85 307 40 340 60 332 18 363 77 350 68 365 123 348 115 361 151 349 195 363 188 353 241 365 229 353 285 360 236 327 258 333 211 297 220 299 166 251Z',
];

// Each light sits on a hand-drawn loop. Matching colours share one opacity animation.
const lamps = [
  [137, 144, 'red'], [170, 162, 'green'],
  [191, 194, 'yellow'], [143, 208, 'red'], [101, 207, 'green'],
  [108, 249, 'yellow'], [156, 265, 'green'], [212, 268, 'red'],
  [223, 310, 'green'], [172, 325, 'yellow'], [116, 329, 'red'], [69, 322, 'yellow'],
];

function spatter() {
  const random = seed('tsa-fir');
  return [[132, 41], [181, 62], [56, 284], [241, 296], [40, 375], [235, 354]].map(([x, y]) =>
    Array.from({ length: 16 }, (_, i) => {
      const a = random() * Math.PI * 2;
      const r = random() * 32;
      return html`<circle cx="${(x + Math.cos(a) * r).toFixed(1)}" cy="${(y + Math.sin(a) * r).toFixed(1)}" r="${i % 6 === 0 ? 2.1 : .95}" opacity="${(.28 + random() * .62).toFixed(2)}"/>`;
    }));
}

export function projectedFir() {
  return html`<div class="fir" aria-hidden="true">
    <svg viewBox="0 0 300 460" fill="currentColor">
      <defs>
        <radialGradient id="fir-light">
          <stop stop-color="currentColor"/><stop offset=".26" stop-color="currentColor" stop-opacity=".5"/>
          <stop offset="1" stop-color="currentColor" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="fir-beam" x2="0" y2="1">
          <stop stop-color="currentColor" stop-opacity="0"/>
          <stop offset=".81" stop-color="currentColor" stop-opacity=".24"/>
          <stop offset="1" stop-color="currentColor"/>
        </linearGradient>
        <pattern id="fir-scan" patternUnits="userSpaceOnUse" width="6" height="5">
          <path d="M0 1H6" stroke="currentColor" stroke-width="1.4"/>
        </pattern>
        <clipPath id="fir-cut">${canopy.map(d => html`<path d="${d}"/>`)}</clipPath>
      </defs>

      <ellipse cx="150" cy="251" rx="136" ry="204" fill="url(#fir-light)" opacity=".44"/>
      <g fill="none" stroke="currentColor">
        <ellipse cx="150" cy="414" rx="102" ry="23" opacity=".48" stroke-dasharray="32 6 8 3"/>
        <ellipse cx="150" cy="414" rx="82" ry="18" stroke-width="2"/>
        <ellipse cx="150" cy="414" rx="67" ry="14" stroke-width="4" stroke-dasharray="1 5"/>
        <ellipse cx="150" cy="414" rx="38" ry="8"/>
      </g>
      <ellipse cx="150" cy="414" rx="104" ry="38" fill="url(#fir-light)"/>
      <path fill="url(#fir-beam)" d="M34 321L143 414H157L264 321ZM98 298L148 417H152L199 298Z"/>
      <path fill="none" stroke="currentColor" d="M37 350L150 414 254 348M83 358L150 414 214 352M150 414V73" opacity=".75"/>
      <path d="M55 414L143 411 150 402 157 411 245 414 157 417 150 423 143 417Z" fill="var(--snow)"/>

      <g clip-path="url(#fir-cut)">
        <rect width="300" height="390" fill="var(--fir-ink)" opacity=".79"/>
        <path d="M150 66L154 345 52 369 109 320 67 329 129 254 90 270 133 201 98 221Z" opacity=".28"/>
        <rect width="300" height="390" fill="url(#fir-scan)" opacity=".62"/>
        <path d="M127 387L150 85 155 391M35 343L162 219 67 340M184 294L149 121 153 264M177 298L274 359 201 324" opacity=".34"/>
      </g>
      <g stroke="currentColor" stroke-linejoin="bevel" stroke-width="2" fill="none">
        ${canopy.map(d => html`<path d="${d}"/>`)}
      </g>
      <path d="M150 85L113 151 139 122 123 136ZM136 145L92 197 127 169 116 174ZM129 187L66 245 107 217 97 220ZM123 224L53 288 92 263 84 263ZM102 287L25 360 66 337 52 340ZM188 181L216 197 200 180ZM212 263L259 300 221 279ZM193 291L272 356 223 326 231 326Z"/>
      <g fill="none" stroke="currentColor" opacity=".8">
        <path d="M132 122L95 167M126 157L73 207M203 203L248 245M91 244L33 299M213 284L285 342" stroke-width="1.8"/>
        <path d="M113 128L102 143M197 161L209 174M71 239L48 255M49 324L27 339M235 274L252 285" stroke-width="3"/>
      </g>

      <path d="M123 133Q152 163 179 162M206 181Q160 219 92 206M79 233Q146 280 234 266M248 297Q165 344 54 320" fill="none" stroke="currentColor" stroke-width="2.3"/>
      <path d="M64 279Q101 302 238 287Q262 284 260 271Q278 296 123 301L151 299Q89 300 64 279ZM273 337Q289 348 218 366Q96 391 17 374Q35 387 119 382L76 389Q204 382 269 356Q294 344 273 337Z"/>
      <path d="M14 368Q78 392 268 357M43 393L122 383M244 351V372M248 354V364" fill="none" stroke="currentColor" stroke-width="1.6"/>
      ${spatter()}

      <circle cx="150" cy="54" r="56" fill="url(#fir-light)" opacity=".68"/>
      <g transform="rotate(-11 150 52)">
        <path fill="var(--fir-ink)" d="M150 10L160 42 196 39 168 60 176 87 149 71 118 90 132 59 104 42 140 42Z"/>
        <path d="M113 96L150 4 180 90 104 42 197 39 117 92 150 14" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="bevel"/>
        <path d="M98 39L186 40 131 46ZM148 20L155 2 178 90ZM113 96L192 36 135 84Z"/>
      </g>
      <path d="M93 18L115 32 95 24ZM119 3L128 25 118 12ZM189 20L211 7 204 17ZM188 64L211 69 185 69Z"/>
    </svg>

    ${['red', 'green', 'yellow'].map(color => html`<svg class="fir__lamps fir__${color}" viewBox="0 0 300 460">
      <defs>
        <radialGradient id="fir-bulb-${color}">
          <stop stop-color="var(--snow)"/><stop offset=".18" stop-color="var(--lamp)"/>
          <stop offset=".42" stop-color="var(--lamp)" stop-opacity=".59"/><stop offset="1" stop-color="var(--lamp)" stop-opacity="0"/>
        </radialGradient>
      </defs>
      ${lamps.map(([x, y, tint]) => tint === color ? html`<g transform="translate(${x} ${y})">
        <circle r="24" fill="url(#fir-bulb-${color})"/>
        <circle r="6.4" fill="var(--lamp)"/><circle r="2.7" fill="var(--snow)"/>
      </g>` : '')}
    </svg>`)}
  </div>`;
}
