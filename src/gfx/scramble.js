/** Text that settles from random glyphs into its final value. Returns a stopper. */
export function scramble(node, ms = 640) {
  const final = node.textContent; const pool = '0123456789ABCDEF#/';
  const t0 = performance.now(); let raf = 0;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms); const keep = Math.floor(final.length * k);
    node.textContent = final.slice(0, keep) + [...final.slice(keep)].map((c) => (/[\s\-·.:/]/.test(c) ? c : pool[(Math.random() * pool.length) | 0])).join('');
    if (k < 1) raf = requestAnimationFrame(step); else node.textContent = final;
  };
  raf = requestAnimationFrame(step);
  return () => { cancelAnimationFrame(raf); node.textContent = final; };
}
