"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import type { SignInMethod } from "../../lib/accounts";
import { confirmCode, continueWith, sendCode, type Result } from "./actions";

const PROVIDERS = [
  { id: "google", label: "Google", icon: "/signin/google.png" },
  { id: "apple", label: "Apple", icon: "/signin/apple.svg" },
  { id: "x", label: "X", icon: "/signin/x.svg" },
] as const;

const RESEND_SECONDS = 30;

function ProviderButtons({ options }: { options: Record<SignInMethod, boolean> }) {
  const { pending, data } = useFormStatus();
  return PROVIDERS.filter(({ id }) => options[id]).map(({ id, label, icon }) => (
    <button key={id} type="submit" name="provider" value={id} className="signin-provider" disabled={pending}>
      <span className="signin-provider-inner">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={icon} alt="" width={20} height={20} />
        {pending && data?.get("provider") === id ? `Opening ${label}…` : `Continue with ${label}`}
      </span>
    </button>
  ));
}

/** Google, Apple, X, or an email address that gets a 6-digit code. Shows only what is switched on. */
export default function SignInForm({ options, next }: { options: Record<SignInMethod, boolean>; next: string }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  /** The address the code went to; set once the first code is sent. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sentTo) codeInput.current?.focus();
  }, [sentTo]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const run = async (action: () => Promise<Result>, done: () => void) => {
    setBusy(true);
    setError("");
    const result = await action().catch((): Result => ({ ok: false, error: "Please check your connection and try again." }));
    if (result.ok) {
      done();
    } else {
      setError(result.error);
      setBusy(false);
    }
    return result.ok;
  };

  const send = (address: string) =>
    run(
      () => sendCode(address),
      () => {
        setSentTo(address);
        setCode("");
        setWait(RESEND_SECONDS);
        setBusy(false);
      }
    );

  const confirm = async (value: string) => {
    if (busy || !sentTo) return;
    const ok = await run(
      () => confirmCode(sentTo, value),
      // A full page load, so the cart and the menu pick up the account. Stays busy until then.
      () => window.location.assign(next)
    );
    if (!ok) {
      setCode("");
      codeInput.current?.focus();
    }
  };

  const message = error && (
    <p className="signin-error" role="alert">
      {error}
    </p>
  );

  if (sentTo) {
    return (
      <>
        <p>
          We sent a 6-digit code to <strong>{sentTo}</strong>. If you don&apos;t see it, check your spam folder.
        </p>
        {message}
        <form
          className="signin-email"
          onSubmit={(e) => {
            e.preventDefault();
            void confirm(code);
          }}
        >
          <label htmlFor="signin-code" className="sr-only">
            6-digit code
          </label>
          <input
            ref={codeInput}
            id="signin-code"
            className="signin-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            maxLength={7}
            value={code}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
              setCode(digits);
              if (digits.length === 6 && digits !== code) void confirm(digits);
            }}
          />
          <button type="submit" className="btn-primary" disabled={busy || code.length < 6}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="signin-links">
          <button type="button" disabled={busy || wait > 0} onClick={() => void send(sentTo)}>
            {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setSentTo(null);
              setError("");
            }}
          >
            Use a different email
          </button>
        </div>
      </>
    );
  }

  const others = options.google || options.apple || options.x;
  return (
    <>
      <p>Save your cart and see your orders on any device.</p>
      {message}
      {others && (
        <form action={continueWith} className="signin-providers">
          <input type="hidden" name="next" value={next} />
          <ProviderButtons options={options} />
        </form>
      )}
      {others && options.email && <div className="signin-or">or</div>}
      {options.email && (
        <form
          className="signin-email"
          onSubmit={(e) => {
            e.preventDefault();
            void send(email.trim());
          }}
        >
          <label htmlFor="signin-email" className="sr-only">
            Email address
          </label>
          <input
            id="signin-email"
            type="email"
            autoComplete="email"
            placeholder="Email address"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Sending your code…" : "Continue with email"}
          </button>
        </form>
      )}
    </>
  );
}
