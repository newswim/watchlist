import { useState } from "react";
import { ThemeToggle, Logo } from "./appearance";
import type { API } from "@/lib/api";

type Step = "email" | "sending" | "ready" | "verifying";

export function Login({ api }: { api: API }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<Step>("email");
  const [error, setError] = useState("");
  const busy = step === "sending" || step === "verifying";
  function reset() {
    setStep("email");
    setCode("");
    setError("");
  }
  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const sending = step === "email";
    setStep(sending ? "sending" : "verifying");
    setError("");
    try {
      const auth = api.client!.auth;
      if (sending) {
        const { error } = await auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: new URL("/", window.location.origin).href },
        });
        if (error) {
          setCode("");
          setStep("email");
          setError(
            error.status === 429 ? "Please wait before requesting another email." : error.message,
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
      if (sending) setCode("");
      setStep(sending ? "email" : "ready");
      setError("Check your connection and try again.");
    }
  }
  return (
    <main className="login">
      <header>
        <Logo />
        <ThemeToggle />
      </header>
      <h1>{step === "email" ? "Your watchlist" : "Check your email"}</h1>
      <form onSubmit={handleSubmit}>
        {step === "email" ? (
          <>
            <label>
              Email address
              <input
                key="email"
                required
                autoComplete="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <button className="primary">Send sign-in email</button>
          </>
        ) : (
          <>
            <p role="status">
              {step === "sending" ? "Sending a sign-in email to " : "Check the email sent to "}
              <strong>{email}</strong>.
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
