import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../contexts/useAuth.ts";
import { LoginForm } from "./LoginForm.tsx";
import { RegisterForm } from "./RegisterForm.tsx";
import { Glass, PixelIcon } from "../Machine";
import { GoogleButton } from "./GoogleButton.tsx";

type AuthTab = "login" | "register";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AuthTab;
}

const WARM_UP_MS = 3000;

/** Signing in and creating an account. Google's button takes a while to load, so
 *  once the page has settled the pop-up is kept ready out of sight. */
export function AuthModal({ isOpen, onClose, initialTab = "login" }: AuthModalProps) {
  const { isAuthenticated, loading } = useAuth();
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    if (loading || isAuthenticated) return;
    const timer = setTimeout(() => setWarm(true), WARM_UP_MS);
    return () => clearTimeout(timer);
  }, [loading, isAuthenticated]);

  if (!isOpen && (!warm || isAuthenticated)) return null;
  return <AuthModalContent isOpen={isOpen} initialTab={initialTab} onClose={onClose} />;
}

function AuthModalContent({ isOpen, initialTab, onClose }: { isOpen: boolean; initialTab: AuthTab; onClose: () => void }) {
  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [error, setError] = useState("");
  const { login, register, loginWithGoogle } = useAuth();
  const modalRef = useRef<HTMLDivElement>(null);

  const [wasOpen, setWasOpen] = useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (isOpen) { setTab(initialTab); setError(""); }
  }

  // Give focus back to whatever opened it
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement;
    return () => { if (opener instanceof HTMLElement) opener.focus(); };
  }, [isOpen]);

  // Focus trap
  useEffect(() => {
    const modal = modalRef.current;
    if (!modal || !isOpen) return;

    const focusable = modal.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    first?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab") return;
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, tab, isOpen]);

  const handleLogin = useCallback(async (email: string, password: string) => {
    setError("");
    try {
      await login(email, password);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Login failed");
    }
  }, [login, onClose]);

  const handleRegister = useCallback(async (email: string, password: string, displayName: string) => {
    setError("");
    try {
      await register(email, password, displayName);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Registration failed");
    }
  }, [register, onClose]);

  const handleGoogle = useCallback(async (idToken: string) => {
    setError("");
    try {
      await loginWithGoogle(idToken);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Google sign-in failed");
    }
  }, [loginWithGoogle, onClose]);

  return createPortal(
    // Escape and the close key do the same from the keyboard
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
    <div className="shade" data-closed={!isOpen || undefined} inert={!isOpen} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="auth-modal-title" className="hatch plate">
        <div className="sheet-bar">
          <h2 id="auth-modal-title">{tab === "login" ? "Welcome Back" : "Create Account"}</h2>
          <button type="button" className="key" onClick={onClose} aria-label="Close"><PixelIcon name="close" /></button>
        </div>
        <Glass label="Account">
          <div className="form">
            <div className="bank" role="group" aria-label="Account">
              <button type="button" aria-pressed={tab === "login"} onClick={() => { setTab("login"); setError(""); }}>Sign In</button>
              <button type="button" aria-pressed={tab === "register"} onClick={() => { setTab("register"); setError(""); }}>Create Account</button>
            </div>
            {isOpen && (tab === "login" ? <LoginForm onSubmit={handleLogin} error={error} /> : <RegisterForm onSubmit={handleRegister} error={error} />)}
            <GoogleButton onToken={handleGoogle} visible={isOpen} />
          </div>
        </Glass>
      </div>
    </div>,
    document.body,
  );
}
