import { useEffect, useState } from "react";

/** How many table rows of `rowHeight` fit in the returned ref's element after
 *  `reserved` px of headings, so a long table can turn pages instead of scrolling. */
export function useRowsThatFit(rowHeight: number, reserved: number, min = 4) {
  // State, not a ref object: the element may only appear once its data has loaded
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [rows, setRows] = useState(8);

  useEffect(() => {
    if (!el) return;
    const measure = () => setRows(Math.max(min, Math.floor((el.clientHeight - reserved) / rowHeight)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [el, rowHeight, reserved, min]);

  return [setEl, rows] as const;
}
