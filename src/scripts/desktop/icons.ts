/**
 * The desktop icons, and the "Ask J.A.R.V.I.S." bar under the core, make way
 * for the windows: each is pushed the shortest way out from under a window
 * that lands on it, carried along while the window keeps coming, and slides
 * back to its place round the core once the window has gone.
 *
 * When the dock comes up (a window maximized, or half the screen covered)
 * they stop making way: everything they open is in the dock by then.
 */
import { pushAway, type PushDirection, type Rect } from "../../lib/desktop/geometry";
import { phoneQuery, type WindowManager } from "./wm";

/** Where an element sits without its push: offsets ignore transforms. */
function home(el: HTMLElement): Rect {
  let x = el.offsetLeft;
  let y = el.offsetTop;
  const parent = el.offsetParent as HTMLElement | null;
  if (parent) {
    const box = parent.getBoundingClientRect();
    x += box.left + parent.clientLeft;
    y += box.top + parent.clientTop;
  }
  return { x, y, width: el.offsetWidth, height: el.offsetHeight };
}

export function makeWayForWindows(wm: WindowManager) {
  const items = [
    ...document.querySelectorAll<HTMLElement>(".desk-icons li"),
    ...document.querySelectorAll<HTMLElement>(".desk-ask"),
  ];
  const topbar = document.querySelector<HTMLElement>(".topbar");
  /** Text on the wallpaper, where a pushed icon should not land if it can help it. */
  const furniture = [...document.querySelectorAll<HTMLElement>(".identity, .widget")];
  let directions: (PushDirection | null)[] = [];

  const settle = () => {
    directions = [];
    items.forEach((el) => el.style.removeProperty("transform"));
  };

  wm.onLayout(({ rects, dock }) => {
    if (dock || rects.length === 0 || phoneQuery.matches) return settle();
    const top = (topbar?.getBoundingClientRect().bottom ?? 0) + 8;
    const bounds: Rect = { x: 8, y: top, width: window.innerWidth - 16, height: window.innerHeight - top - 8 };
    const avoid = furniture
      .map((el) => el.getBoundingClientRect())
      .filter((box) => box.width > 0)
      .map(({ x, y, width, height }) => ({ x, y, width, height }));
    const pushed = pushAway(items.map(home), rects, bounds, directions, 12, avoid);
    directions = pushed.map((each) => each.direction);
    pushed.forEach(({ x, y }, i) => {
      const transform = x || y ? `translate(${Math.round(x)}px, ${Math.round(y)}px)` : "";
      if (items[i]!.style.transform !== transform) items[i]!.style.transform = transform;
    });
  });
}
