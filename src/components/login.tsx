import { Cinema } from "./cinema";
import { useState } from "react";
import { ThemeToggle, Logo } from "./appearance";
import type { API } from "@/lib/api";

type Step = "email" | "sending" | "ready" | "verifying";

export function Login({ api }: { api: API }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<Step>("email");
  const [error, setError] = useState("");
  const showEmail = step === "email" || step === "sending";
  const busy = step === "sending" || step === "verifying";

  function reset() {
    setStep("email");
    setCode("");
    setError("");
  }

  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setStep(showEmail ? "sending" : "verifying");
    setError("");
    try {
      const auth = api.client!.auth;
      if (showEmail) {
        const { error } = await auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: new URL("/", window.location.origin).href },
        });
        if (error) {
          setStep("email");
          setError(
            error.status === 429
              ? "Too many sign-in requests. Check your inbox for an unused link or try again later."
              : error.status === 0
                ? "Check your connection and try again."
                : error.message,
          );
        } else setStep("ready");
        return;
      }
      const { error } = await auth.verifyOtp({
        email: email.trim(),
        type: "email",
        token: code.trim(),
      });
      if (error) {
        setStep("ready");
        setError(
          error.status === 429
            ? "Please wait before trying again."
            : "Code invalid or expired. Try the latest email.",
        );
      }
    } catch {
      setStep(showEmail ? "email" : "ready");
      setError("Check your connection and try again.");
    }
  }

  return (
    <main className="login">
      <header>
        <Logo />
        <ThemeToggle />
      </header>
      {showEmail && <Cinema />}
      <h1>{showEmail ? "Your watchlist" : "Check your email"}</h1>
      <form onSubmit={handleSubmit}>
        {showEmail ? (
          <>
            <p>Sign in to save movies and series across your devices.</p>
            <label>
              Email address
              <input
                key="email"
                required
                autoComplete="email"
                type="email"
                readOnly={busy}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
              />
            </label>
            <button className="primary" disabled={busy} aria-live="polite">
              {busy ? "Sending…" : "Send sign-in email"}
            </button>
          </>
        ) : (
          <>
            <p role="status">
              We sent a sign-in link to <strong>{email}</strong>.
            </p>
            <p>
              Open the sign-in link in the browser you want to use. To stay in this browser, copy
              the link from your email and paste it into the address bar here.
            </p>
            <label>
              Sign-in code (if included)
              <input
                key="verification"
                autoFocus
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                readOnly={step === "verifying"}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy || !code.trim()}>
              {step === "verifying" ? "Signing in…" : "Sign in"}
            </button>
            <button type="button" disabled={busy} onClick={reset}>
              Change email
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}
