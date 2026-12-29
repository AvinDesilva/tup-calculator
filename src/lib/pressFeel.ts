const MIN_DOWN = 110; // ms a button stays down, so a quick tap is still seen
const TICK = 8; // ms of vibration

const buttonAt = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>("button:not(:disabled), a.key") : null;

/** Makes every button on the page press like a real one. Marks the button under
 *  a finger, mouse or key with data-down, which the styles turn into travel, and
 *  gives a tick of vibration on touch where the device has it. */
export function installPressFeel(doc: Document) {
  let down: HTMLElement | null = null;
  let since = 0;

  const release = () => {
    const button = down;
    if (!button) return;
    down = null;
    setTimeout(() => { if (button !== down) button.removeAttribute("data-down"); }, Math.max(0, MIN_DOWN - (performance.now() - since)));
  };
  const press = (button: HTMLElement | null) => {
    if (button === down) return;
    release();
    if (!button) return;
    down = button;
    since = performance.now();
    button.setAttribute("data-down", "");
  };

  doc.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    const button = buttonAt(e.target);
    press(button);
    if (button && e.pointerType === "touch") navigator.vibrate?.(TICK);
  });
  doc.addEventListener("pointerup", release);
  doc.addEventListener("pointercancel", release);
  // Sliding off a button lets it up, as letting go there won't click it
  doc.addEventListener("pointerout", e => { if (down && !(e.relatedTarget instanceof Node && down.contains(e.relatedTarget))) release(); });
  doc.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && !e.repeat) press(buttonAt(e.target));
  });
  doc.addEventListener("keyup", release);
  window.addEventListener("blur", release);
}
