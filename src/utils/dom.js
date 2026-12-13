/**
 * Tiny, dependency-free templating. `html` escapes every interpolation unless it is
 * already a SafeHTML value (from `html` itself or `raw`). Arrays are joined.
 */
class SafeHTML {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new SafeHTML(String(s ?? ''));

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

function piece(v) {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (v instanceof SafeHTML) return v.s;
  if (Array.isArray(v)) return v.map(piece).join('');
  return esc(v);
}

export function html(strings, ...vals) {
  let out = '';
  strings.forEach((str, i) => { out += str + (i < vals.length ? piece(vals[i]) : ''); });
  return new SafeHTML(out);
}

/** A list of templates renders like one template, never with String(array)'s commas between them. */
export function render(el, tpl) { el.innerHTML = String(Array.isArray(tpl) ? html`${tpl}` : tpl); return el; }
export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Adds a listener and returns a disposer. */
export function on(target, type, fn, opts) {
  target.addEventListener(type, fn, opts);
  return () => target.removeEventListener(type, fn, opts);
}

/** Delegated listener: on(root, 'click', '[data-x]', fn) */
export function delegate(root, type, selector, fn) {
  return on(root, type, (e) => {
    const t = e.target.closest(selector);
    if (t && root.contains(t)) fn(e, t);
  });
}

export function el(tag, attrs = {}, inner = '') {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    n.setAttribute(k, v === true ? '' : v);
  }
  if (inner) n.innerHTML = String(inner);
  return n;
}

/** Collects disposers so a page can clean up everything on unmount. */
export function disposer() {
  const fns = [];
  const add = (fn) => { if (typeof fn === 'function') fns.push(fn); return fn; };
  add.run = () => { while (fns.length) { try { fns.pop()(); } catch (e) { console.warn(e); } } };
  return add;
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Updates the hash without triggering navigation. Sandboxed frames may refuse it. */
export function replaceHash(hash) {
  try { history.replaceState(null, '', hash); } catch { /* sandboxed: keep state in memory */ }
}
