import { useState, type FormEvent } from "react";
import { signIn } from "../lib/auth";
import "../styles/sign-in.css";

/** The sign-in screen (R27, D13), shown at the page's own URL until someone signs in. */
export function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const problem = await signIn(email.trim(), password);
    // On success the app replaces this screen, so only a problem needs showing.
    if (problem) {
      setError(problem);
      setBusy(false);
    }
  }

  return (
    <main className="sign-in">
      <div className="sign-in-panel">
        <div className="brand sign-in-brand">
          <span className="mark" aria-hidden="true">
            <i />
          </span>
          <span className="brand-name">Accountable</span>
        </div>
        <h1 className="sign-in-title">Sign in</h1>
        <form className="form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="sign-in-email">Email</label>
            <input
              id="sign-in-email"
              className="input"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="sign-in-password">Password</label>
            <input
              id="sign-in-password"
              className="input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {error && (
            <p className="sign-in-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn primary sign-in-button" disabled={busy}>
            {busy ? "Signing in" : "Sign in"}
          </button>
        </form>
      </div>
      <p className="sign-in-note">New here? Ask whoever runs Accountable to add you.</p>
    </main>
  );
}
