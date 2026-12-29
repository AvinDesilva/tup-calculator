import { useState } from "react";
import type { ReactNode } from "react";
import { Deck, Glass, Machine } from "../Machine";
import type { MachineState } from "../Machine";
import { MANUAL_PAGES } from "./pages.tsx";

interface MethodologyPageProps {
  machine: MachineState;
  marquee: ReactNode;
  onBack: () => void;
  /** Id of the page to open at. */
  openAt?: string;
}

/** The manual: how payback is worked out, one page on the glass at a time. */
export function MethodologyPage({ machine, marquee, onBack, openAt }: MethodologyPageProps) {
  const [index, setIndex] = useState(() => Math.max(0, MANUAL_PAGES.findIndex(p => p.id === openAt)));
  const [contentsOpen, setContentsOpen] = useState(false);
  const { id, n, title, sub, content } = MANUAL_PAGES[index];
  const single = machine.layout === "single";

  const turnTo = (i: number) => { setIndex(i); setContentsOpen(false); };

  const contents = (
    <Glass label="Contents">
      <nav className="toc" aria-label="Contents">
        {MANUAL_PAGES.map((p, i) => (
          <button key={p.id} type="button" aria-current={i === index ? "page" : undefined} onClick={() => turnTo(i)}>
            <span>{p.n}</span><span>{p.title}</span>
          </button>
        ))}
      </nav>
    </Glass>
  );

  const page = (
    <Glass key={id} label={title}>
      <article className="manual">
        <header className="manual-head">
          {n && <span aria-hidden="true">{n}</span>}
          <div><h1>{title}</h1><p className="label">{sub}</p></div>
        </header>
        {content}
        <p className="fine">TUP Calculator: for educational purposes only. Not financial advice.</p>
      </article>
    </Glass>
  );

  return (
    <Machine
      {...machine}
      marquee={marquee}
      main={single && !contentsOpen ? page : contents}
      wing={single ? undefined : page}
      deck={
        <>
          <div className="sr-only" aria-live="polite">Page {index + 1} of {MANUAL_PAGES.length}: {title}</div>
          <Deck label="Manual" buttons={[
            { id: "back", label: "Back", icon: "home", onPress: onBack },
            ...(single ? [{ id: "contents", label: "Contents", icon: "book" as const, pressed: contentsOpen, onPress: () => setContentsOpen(o => !o) }] : []),
            { id: "prev", label: "Prev", icon: "left", disabled: index === 0, onPress: () => turnTo(index - 1) },
            { id: "next", label: "Next", icon: "right", disabled: index === MANUAL_PAGES.length - 1, onPress: () => turnTo(index + 1) },
          ]} />
        </>
      }
    />
  );
}
