"use client";

import { useEffect } from "react";

/** Progressive enhancement: content stays visible without JavaScript. */
export default function PublicMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".public-shell");
    const targets = document.querySelectorAll<HTMLElement>("[data-motion='reveal']");
    if (!root || !targets.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    // Don't hide content that is already in view when hydration finishes.
    for (const element of targets) {
      if (element.getBoundingClientRect().top < window.innerHeight * 0.96) {
        element.classList.add("is-visible");
      }
    }
    root.classList.add("studio-motion-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -7% 0px", threshold: 0.08 },
    );
    targets.forEach((element) => observer.observe(element));
    return () => {
      observer.disconnect();
      root.classList.remove("studio-motion-ready");
    };
  }, []);
  return null;
}
