import { useEffect, useRef } from "react";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

interface GoogleButtonProps {
  onToken: (idToken: string) => void;
  /** Whether the person can see it. It is drawn before that, so it is ready. */
  visible: boolean;
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export function GoogleButton({ onToken, visible }: GoogleButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const drawnWidth = useRef(0);
  const handler = useRef(onToken);
  useEffect(() => { handler.current = onToken; }, [onToken]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    const clientId = GOOGLE_CLIENT_ID;

    // Google's button has a fixed width, so it is only drawn again when that changes
    function draw() {
      const el = containerRef.current;
      if (!window.google || !el) return;
      const width = Math.min(400, Math.max(200, el.offsetWidth));
      if (width === drawnWidth.current) return;
      if (!drawnWidth.current) {
        window.google.accounts.id.initialize({ client_id: clientId, callback: response => handler.current(response.credential) });
      }
      drawnWidth.current = width;
      el.replaceChildren();
      window.google.accounts.id.renderButton(el, {
        type: "standard",
        shape: "rectangular",
        theme: "filled_black",
        text: "continue_with",
        size: "large",
        width,
      });
    }

    if (window.google) {
      draw();
      return;
    }
    // Wait for script to load
    const check = setInterval(() => {
      if (window.google) { clearInterval(check); draw(); }
    }, 200);
    return () => clearInterval(check);
  }, [visible]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div>
      <div className="label" style={{ textAlign: "center", marginBottom: 12 }}>or</div>
      <div ref={containerRef} className="google-key" />
    </div>
  );
}
