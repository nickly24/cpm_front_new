import { createContext, useLayoutEffect, useRef } from "react";
export const CollapseDeck = createContext(null);
export function DeckLayer({ route, label, onDismiss, busy, children }) {
  const sheet = useRef(),
    scroll = useRef(),
    shade = useRef(),
    close = useRef();
  const requestClose = () => close.current?.();
  const saving = useRef(false);
  useLayoutEffect(() => {
    saving.current = busy;
  }, [busy]);
  useLayoutEffect(() => {
    const el = sheet.current,
      box = scroll.current,
      bg = shade.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let motion,
      fade,
      closing = false,
      drag = null,
      offset = 0;
    const height = () => el.clientHeight;
    const position = (n) => {
      offset = n;
      el.style.borderRadius = n ? "24px 24px 0 0" : "";
      el.style.transform = n ? "translate3d(0," + n + "px,0)" : "";
      bg.style.opacity = 1 - n / height();
    };
    function slide(n, ms, finish) {
      if (reduced) {
        position(n);
        finish?.();
        return;
      }
      const t = {
        duration: ms,
        easing: n ? "cubic-bezier(.35,0,.65,.4)" : "cubic-bezier(.2,.8,.24,1)",
      };
      const start = getComputedStyle(el).transform,
        opacity = getComputedStyle(bg).opacity,
        radius = getComputedStyle(el).borderRadius;
      motion?.cancel();
      fade?.cancel();
      position(n);
      motion = el.animate(
        [
          { transform: start, borderRadius: radius },
          {
            transform: el.style.transform || "none",
            borderRadius: el.style.borderRadius || "0px",
          },
        ],
        t,
      );
      fade = bg.animate([{ opacity }, { opacity: bg.style.opacity }], t);
      motion.onfinish = () => {
        motion = null;
        finish?.();
      };
    }
    function dismiss() {
      if (saving.current) {
        slide(0, 200);
        return;
      }
      if (closing || document.querySelector("dialog[open]")) return;
      closing = true;
      el.style.pointerEvents = "none";
      slide(
        height(),
        Math.max(140, Math.round(265 * (1 - offset / height()))),
        () => onDismiss(),
      );
    }
    close.current = () => dismiss();
    function escape(e) {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        e.target.closest("input,textarea,dialog") ||
        document.querySelector("dialog[open]")
      )
        return;
      e.preventDefault();
      dismiss();
    }
    function begin(e) {
      drag = null;
      if (
        closing ||
        e.touches.length !== 1 ||
        box.scrollTop > 0 ||
        e.target.closest("dialog,input,textarea,select,.playerBar,.pills") ||
        document.querySelector("dialog[open]")
      )
        return;
      const t = e.touches[0];
      drag = {
        x: t.clientX,
        y: t.clientY,
        time: e.timeStamp,
        last: t.clientY,
        active: false,
        speed: 0,
      };
    }
    function move(e) {
      if (!drag) return;
      if (e.touches.length !== 1) {
        cancel();
        return;
      }
      const t = e.touches[0],
        dy = t.clientY - drag.y,
        dx = t.clientX - drag.x;
      if (!drag.active) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (
          dy <= 0 ||
          dy < Math.abs(dx) * 1.2 ||
          box.scrollTop > 0 ||
          !e.cancelable
        ) {
          drag = null;
          return;
        }
        drag.active = true;
        motion?.cancel();
        fade?.cancel();
      }
      if (e.cancelable) e.preventDefault();
      const dt = Math.max(1, e.timeStamp - drag.time);
      drag.speed = (t.clientY - drag.last) / dt;
      drag.last = t.clientY;
      drag.time = e.timeStamp;
      position(Math.max(0, dy - 4));
    }
    function cancel() {
      if (drag?.active) slide(0, 205);
      drag = null;
    }
    function end(e) {
      if (drag?.active) {
        if (e.cancelable) e.preventDefault();
        const quick = e.timeStamp - drag.time < 95 && drag.speed > 0.56;
        if (offset > Math.min(150, height() * 0.22) || (quick && offset > 44))
          dismiss();
        else slide(0, 210);
      }
      drag = null;
    }
    let pointer = null;
    function press(e) {
      if (
        e.pointerType === "touch" ||
        e.button !== 0 ||
        closing ||
        box.scrollTop > 0 ||
        e.target.closest("button,dialog,input") ||
        e.clientY >
          (box.querySelector(".deckProfile")?.getBoundingClientRect().bottom ??
            0)
      )
        return;
      e.preventDefault();
      pointer = e.pointerId;
      box.setPointerCapture(pointer);
      begin({ target: e.target, touches: [e], timeStamp: e.timeStamp });
    }
    function pull(e) {
      if (pointer === e.pointerId)
        move({
          touches: [e],
          timeStamp: e.timeStamp,
          cancelable: true,
          preventDefault: () => e.preventDefault(),
        });
    }
    function release(e) {
      if (pointer !== e.pointerId) return;
      pointer = null;
      if (e.type === "pointerup") end(e);
      else cancel();
    }
    const events = {
      pointerdown: press,
      pointermove: pull,
      pointerup: release,
      pointercancel: release,
      touchstart: begin,
      touchmove: move,
      touchend: end,
      touchcancel: cancel,
    };
    for (const [k, fn] of Object.entries(events))
      box.addEventListener(k, fn, {
        passive: k === "touchstart" || k === "touchcancel",
      });
    window.addEventListener("keydown", escape);
    if (!reduced) {
      position(height());
      slide(0, 355);
    }
    return () => {
      window.removeEventListener("keydown", escape);
      for (const [k, fn] of Object.entries(events))
        box.removeEventListener(k, fn);
      motion?.cancel();
      fade?.cancel();
    };
  }, [onDismiss]);
  useLayoutEffect(() => {
    scroll.current.scrollTop = 0;
    scroll.current
      .querySelector(".deckNav button")
      ?.focus({ preventScroll: true });
  }, [route]);
  return (
    <div className="deckLayer">
      <div className="shade" ref={shade} />
      <div
        className="deckSheet"
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <div className="sheetScroll" ref={scroll}>
          <div className="neo deck">
            <div className="wrap">
              <CollapseDeck.Provider value={requestClose}>
                {children}
              </CollapseDeck.Provider>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
