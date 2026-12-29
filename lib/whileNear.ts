/**
 * Runs `update` once per frame while the page scrolls or resizes, but only
 * while `el` is on screen or close to it. Reading positions on every scroll
 * for something far away made the whole page work for nothing. Returns the
 * clean-up.
 */
export function whileNear(el: Element, update: () => void): () => void {
  let raf = 0;
  let listening = false;
  const run = () => {
    raf = 0;
    update();
  };
  const ask = () => {
    if (!raf) raf = requestAnimationFrame(run);
  };
  const stop = () => {
    listening = false;
    window.removeEventListener("scroll", ask);
    window.removeEventListener("resize", ask);
  };
  const near = new IntersectionObserver(
    ([entry]) => {
      // Once more on the way out, so it rests on its final state.
      ask();
      if (entry.isIntersecting && !listening) {
        listening = true;
        window.addEventListener("scroll", ask, { passive: true });
        window.addEventListener("resize", ask);
      } else if (!entry.isIntersecting) stop();
    },
    { rootMargin: "25% 0px" },
  );
  update();
  near.observe(el);
  return () => {
    near.disconnect();
    stop();
    if (raf) cancelAnimationFrame(raf);
  };
}
