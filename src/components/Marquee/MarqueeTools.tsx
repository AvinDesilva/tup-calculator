import { useEffect, useRef, useState } from "react";
import type { Ref } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../contexts/useAuth.ts";
import { useCoinScore } from "../../hooks/useCoinScore.ts";
import { PixelIcon } from "../Machine";

interface MarqueeToolsProps {
  playing: boolean;
  onToggleGame: () => void;
  onShowGuide: () => void;
  onShowManual: () => void;
  onSignIn: () => void;
  onWatchlist: () => void;
}

/** The small keys at the right end of the marquee. */
export function MarqueeTools({ playing, onToggleGame, onShowGuide, onShowManual, onSignIn, onWatchlist }: MarqueeToolsProps) {
  return (
    <div className="marquee-tools">
      <button type="button" className="key" onClick={onToggleGame} aria-pressed={playing} aria-label="Coin game" title={playing ? "Stop the coin game" : "Play the coin game"}><PixelIcon name="gamepad" size={18} /></button>
      <button type="button" className="key" onClick={onShowGuide} aria-label="AI integration guide" title="AI integration guide"><PixelIcon name="robot" size={18} /></button>
      <button type="button" className="key" onClick={onShowManual} aria-label="Read methodology" title="Read methodology"><PixelIcon name="book" size={18} /></button>
      <Account onSignIn={onSignIn} onWatchlist={onWatchlist} />
    </div>
  );
}

function Account({ onSignIn, onWatchlist }: Pick<MarqueeToolsProps, "onSignIn" | "onWatchlist">) {
  const { user, isAuthenticated, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [top, setTop] = useState(0);

  useEffect(() => {
    if (!open) return;
    const onPress = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("mousedown", onPress);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPress);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!isAuthenticated) {
    return <button type="button" className="key" onClick={onSignIn} aria-label="Sign in" title="Sign in"><PixelIcon name="key" size={18} /></button>;
  }

  const letter = (user?.displayName?.[0] || user?.email?.[0] || "?").toUpperCase();
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="avatar"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => {
          setTop(triggerRef.current?.getBoundingClientRect().bottom ?? 0);
          setOpen(o => !o);
        }}
      >
        {user?.avatarUrl ? <img src={user.avatarUrl} alt="" /> : letter}
      </button>
      {open && (
        <AccountMenu ref={menuRef} top={top} name={user?.displayName || user?.email || ""}
          onWatchlist={() => { setOpen(false); onWatchlist(); }}
          onSignOut={() => { setOpen(false); logout(); }} />
      )}
    </>
  );
}

function AccountMenu({ ref, top, name, onWatchlist, onSignOut }: { ref: Ref<HTMLDivElement>; top: number; name: string; onWatchlist: () => void; onSignOut: () => void }) {
  const score = useCoinScore();
  // Outside the marquee, whose stepped corners cut off what hangs out of it
  return createPortal(
    <div ref={ref} className="drop" style={{ position: "fixed", top: top + 6, right: 10, width: 220 }}>
      <div className="drop-row" style={{ color: "var(--text2)", cursor: "default" }}><span className="drop-name">{name}</span></div>
      <div className="drop-row" style={{ cursor: "default" }}><PixelIcon name="coin" color="var(--amber)" />Score {score.toLocaleString("en-US")}</div>
      <button type="button" className="drop-row" onClick={onWatchlist}><PixelIcon name="star" />Watchlist</button>
      <button type="button" className="drop-row" onClick={onSignOut}><PixelIcon name="key" />Sign out</button>
    </div>,
    document.body,
  );
}
