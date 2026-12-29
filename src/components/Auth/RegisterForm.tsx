import { useState } from "react";

interface RegisterFormProps {
  onSubmit: (email: string, password: string, displayName: string) => Promise<void>;
  error: string;
}

export function RegisterForm({ onSubmit, error }: RegisterFormProps) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(email, password, displayName);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="form">
      <div className="field">
        <label htmlFor="reg-name" className="label">
          Display Name
        </label>
        <input
          id="reg-name"
          type="text"
          required
          autoComplete="name"
          value={displayName}
          onChange={e => setDisplayName(e.target.value)}
          aria-describedby={error ? "reg-error" : undefined}
        />
      </div>

      <div className="field">
        <label htmlFor="reg-email" className="label">
          Email
        </label>
        <input
          id="reg-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="reg-password" className="label">
          Password <span style={{ textTransform: "none" }}>(min. 8 characters)</span>
        </label>
        <input
          id="reg-password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
      </div>

      {error && (
        <div id="reg-error" role="alert" className="error">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="key"
        data-tone="go"
        data-wide
      >
        {submitting ? "Creating account..." : "Create Account"}
      </button>
    </form>
  );
}
