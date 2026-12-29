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
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export function GoogleButton({ onToken }: GoogleButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || initialized.current) return;
    const clientId = GOOGLE_CLIENT_ID;

    function init() {
      if (!window.google || !containerRef.current || initialized.current) return;
      initialized.current = true;
      const width = Math.min(400, Math.max(200, containerRef.current.offsetWidth));
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => onToken(response.credential),
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        type: "standard",
        shape: "rectangular",
        theme: "filled_black",
        text: "continue_with",
        size: "large",
        width,
      });
    }

    if (window.google) {
      init();
    } else {
      // Wait for script to load
      const check = setInterval(() => {
        if (window.google) { clearInterval(check); init(); }
      }, 200);
      return () => clearInterval(check);
    }
  }, [onToken]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div>
      <div className="label" style={{ textAlign: "center", marginBottom: 12 }}>or</div>
      <div ref={containerRef} style={{ display: "flex", justifyContent: "center", overflow: "hidden", colorScheme: "dark" }} />
    </div>
  );
}
