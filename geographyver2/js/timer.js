/* Study time: counts only seconds in which the student is really doing something. Nothing counts while the screen is
   hidden, or after 40 seconds without a tap, key press or scroll (listening to audio counts as doing something). */
const Timer = (() => {
  const IDLE = 40000, TICK = 5000;
  let context = null, lastTouch = Date.now(), lastTick = Date.now(), handle = null;
  const touch = (now = Date.now()) => { lastTouch = now };
  const tick = (now = Date.now(), visible = document.visibilityState == "visible", listening = !player.paused) => {
    const elapsed = Math.min(now - lastTick, TICK * 2); lastTick = now;       // never credit more than one missed beat
    if (context && visible && elapsed > 0 && (now - lastTouch <= IDLE || listening)) Store.addTime(context, elapsed / 1000);
  };
  return {
    set(kind) { context = kind; touch() },      // what the student is doing: read, quiz, match, order, gap, words (or null)
    touch, tick,
    reset(now = Date.now()) { lastTick = now; lastTouch = now },
    start() { lastTick = Date.now(); handle ??= setInterval(() => tick(), TICK) },
    stop() { clearInterval(handle); handle = null }
  };
})();
["pointerdown", "keydown", "scroll", "input"].forEach(e => addEventListener(e, () => Timer.touch(), { passive: true, capture: true }));
