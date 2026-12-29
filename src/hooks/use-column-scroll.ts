import { useEffect, useRef, useState } from "react";

export function useColumnScroll(tableIndex: number, shown = true) {
  const viewport = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const area = viewport.current;
    if (!shown || !area) return;
    area.scrollLeft = 0;
    const update = () => {
      setCanScrollLeft(area.scrollLeft > 1);
      setCanScrollRight(area.scrollWidth - area.clientWidth - area.scrollLeft > 1);
    };
    const observer = new ResizeObserver(update);
    observer.observe(area);
    if (area.firstElementChild) observer.observe(area.firstElementChild);
    area.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      area.removeEventListener("scroll", update);
    };
  }, [tableIndex, shown]);

  function scrollColumns(direction: -1 | 1) {
    const area = viewport.current;
    if (!area) return;
    area.scrollBy({
      left: direction * area.clientWidth * 0.8,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  return { viewport, canScrollLeft, canScrollRight, scrollColumns };
}
