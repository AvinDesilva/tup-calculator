import { useEffect, useRef, useState } from "react";

/** How many table rows of `rowHeight` fit in the returned ref's element after
 *  `reserved` px of headings, so a long table can turn pages instead of scrolling. */
export function useRowsThatFit(rowHeight: number, reserved: number, min = 4) {
  const ref = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState(8);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setRows(Math.max(min, Math.floor((el.clientHeight - reserved) / rowHeight)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [rowHeight, reserved, min]);

  return [ref, rows] as const;
}
