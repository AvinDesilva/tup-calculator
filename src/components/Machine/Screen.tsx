import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export interface ScreenPage<Id extends string = string> {
  id: Id;
  label: string;
  content: ReactNode;
  /** For content that fits itself to the glass (charts, paged tables) instead of scrolling. */
  fill?: boolean;
}

interface ScreenProps<Id extends string> {
  /** Names the screen for screen readers. */
  title: string;
  pages: ScreenPage<Id>[];
  page: Id;
  onPageChange: (id: Id) => void;
}

/** The glass and the row of small channel buttons above it. */
export function Screen<Id extends string>({ title, pages, page, onPageChange }: ScreenProps<Id>) {
  const current = pages.find(p => p.id === page) ?? pages[0];
  return (
    <section className="screen" aria-label={title}>
      {pages.length > 1 && (
        <div className="channels" role="group" aria-label={`${title} screens`}>
          {pages.map(p => (
            <button key={p.id} type="button" className="channel" aria-pressed={p.id === current.id} onClick={() => onPageChange(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      )}
      <Glass key={current.id} label={`${title}: ${current.label}`} fill={current.fill}>{current.content}</Glass>
    </section>
  );
}

/** Lit glass. Scrolls inside itself when the content is taller, and shows it. */
export function Glass({ label, fill, children }: { label: string; fill?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ above: false, below: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const above = el.scrollTop > 4;
      const below = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
      setMore(m => m.above === above && m.below === below ? m : { above, below });
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, []);

  const scrolls = more.above || more.below;
  return (
    <div className="glass" data-above={more.above || undefined} data-below={more.below || undefined}>
      {/* Focusable only while it scrolls, so arrow keys can reach all of it */}
      <div ref={ref} className="glass-body" role="region" aria-label={label} {...(scrolls ? { tabIndex: 0 } : {})}>
        <div className={fill ? "glass-content is-fill" : "glass-content"}>{children}</div>
      </div>
    </div>
  );
}
