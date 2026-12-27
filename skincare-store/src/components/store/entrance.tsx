"use client";

import { useLayoutEffect } from "react";

/** How long everything on a page takes to load in. */
const TOTAL = 3000;
const ROWS = 1400;
const NUMBER = /\d[\d,]*(\.\d+)?/;
const EASE = "cubic-bezier(0.25, 0.6, 0.3, 1)";

type Play = { animations: Animation[]; numbers: Text[] };

/**
 * Loads a page in over three seconds: sections rise, numbers count up, charts draw.
 * Plays once per visit to a page, each section when it is first seen. Elements opt in with
 * data-count (a number) and data-grow (draw, x, y, wipe or turn). Nothing is blocked meanwhile.
 */
export function Entrance() {
  useLayoutEffect(() => {
    const main = document.querySelector("main");
    if (!main || !main.animate || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const plays = new Map<Element, Play>();
    let frame = 0;
    let stopped = false;
    const blocks = [...main.querySelectorAll(".panel")].filter((p) => !p.parentElement?.closest(".panel"));
    // held at their first frame until the section is seen
    for (const block of blocks) plays.set(block, prepare(block));

    const counting = new Map<Text, { from: number; end: number; decimals: number; text: string; last: string }>();
    function tick(now: number) {
      for (const [node, c] of counting) {
        const share = Math.min(1, (now - c.from) / TOTAL);
        // fresh figures arrived from the shop: leave them alone
        if (node.nodeValue !== c.last) { counting.delete(node); continue; }
        const value = c.end * (1 - (1 - share) ** 3);
        c.last = share === 1 ? c.text : c.text.replace(NUMBER, value.toLocaleString("en-IN", { minimumFractionDigits: c.decimals, maximumFractionDigits: c.decimals }));
        node.nodeValue = c.last;
        if (share === 1) counting.delete(node);
      }
      frame = counting.size ? requestAnimationFrame(tick) : 0;
    }
    function play(block: Element) {
      const { animations, numbers } = plays.get(block)!;
      animations.forEach((a) => a.play());
      const from = performance.now();
      for (const node of numbers) {
        const text = node.nodeValue ?? "";
        const found = text.match(NUMBER);
        if (found) counting.set(node, { from, end: Number(found[0].replaceAll(",", "")), decimals: found[1] ? found[1].length - 1 : 0, text, last: text });
      }
      if (counting.size) { cancelAnimationFrame(frame); tick(from); }
    }
    function finish() {
      cancelAnimationFrame(frame);
      for (const [node, c] of counting) if (node.nodeValue === c.last) node.nodeValue = c.text;
      counting.clear();
      for (const { animations } of plays.values()) animations.forEach((a) => a.cancel());
    }

    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { seen.unobserve(e.target); play(e.target); }
    });
    // on the first visit, wait for the opening animation to leave the screen
    const opening = document.querySelector(".splash")?.getAnimations() ?? [];
    Promise.allSettled(opening.map((a) => a.finished)).then(() => { if (!stopped) blocks.forEach((b) => seen.observe(b)); });
    const stop = () => { stopped = true; seen.disconnect(); finish(); };
    window.addEventListener("beforeprint", stop);
    return () => { window.removeEventListener("beforeprint", stop); stop(); };
  }, []);
  return null;
}

function prepare(block: Element): Play {
  const animations: Animation[] = [];
  const add = (el: Element, frames: Keyframe[], duration: number, delay = 0, easing = EASE) => {
    const a = el.animate(frames, { duration, delay, easing, fill: "backwards" });
    a.pause();
    animations.push(a);
  };
  add(block, [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], 600);

  const rows = [...block.querySelectorAll("tbody tr, ul > li, ol > li")];
  // sections without a list or chart, such as forms, load in field by field
  if (!rows.length && !block.querySelector("[data-grow], [data-count], .recharts-responsive-container")) rows.push(...block.querySelectorAll("h2, p, label, .seg, .choice, button.control"));
  const step = Math.min(140, ROWS / Math.max(rows.length, 1));
  rows.forEach((row, i) => add(row, [{ opacity: 0, transform: "translateX(-14px)" }, { opacity: 1, transform: "none" }], TOTAL - ROWS - 200, 200 + i * step));

  for (const el of block.querySelectorAll<HTMLElement | SVGGeometryElement>("[data-grow], .recharts-responsive-container")) {
    const kind = el.dataset.grow ?? "wipe";
    if (kind === "draw" && "getTotalLength" in el) {
      const length = el.getTotalLength();
      add(el, [{ strokeDasharray: `0 ${length}` }, { strokeDasharray: el.getAttribute("stroke-dasharray") ?? `${length} ${length}` }], TOTAL);
    } else if (kind === "turn") add(el, [{ transform: `rotate(${el.dataset.from}deg)` }, { transform: "rotate(0deg)" }], TOTAL);
    else if (kind === "x") add(el, [{ transform: "scaleX(0)", transformOrigin: "left" }, { transform: "none", transformOrigin: "left" }], TOTAL);
    else if (kind === "y") add(el, [{ transform: "scaleY(0)", transformOrigin: "bottom" }, { transform: "none", transformOrigin: "bottom" }], TOTAL);
    else add(el, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], TOTAL);
  }

  const numbers = [...block.querySelectorAll("[data-count]")].flatMap((el) => [...el.childNodes].filter((n): n is Text => n.nodeType === Node.TEXT_NODE && NUMBER.test(n.nodeValue ?? "")));
  return { animations, numbers };
}
