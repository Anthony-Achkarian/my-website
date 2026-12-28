"use client";

import Link from "next/link";
import { useState } from "react";

/** Leaves an email address with us, to hear when the first version is ready. */
export default function NotifyForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/arkwright", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.ok) return setStatus("done");
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "That didn't go through. Try again in a minute.");
    } catch {
      setError("That didn't go through. Check your connection and try again.");
    }
    setStatus("idle");
  };

  return (
    <div className="arkwright-notify" aria-live="polite">
      {status === "done" ? (
        <p className="arkwright-done">Thanks. We&rsquo;ll email you when it&rsquo;s ready.</p>
      ) : (
        <>
          <form className="arkwright-form" onSubmit={submit}>
            <label htmlFor="arkwright-email" className="sr-only">
              Your email
            </label>
            <input
              id="arkwright-email"
              type="email"
              placeholder="Your email"
              autoComplete="email"
              maxLength={254}
              required
              aria-describedby="arkwright-note"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" disabled={status === "sending"}>
              {status === "sending" ? "Sending…" : "Tell me when it’s ready"}
            </button>
          </form>
          {/* A problem takes the note's place, so nothing on the page moves */}
          <p className={error ? "arkwright-note is-error" : "arkwright-note"} id="arkwright-note">
            {error || (
              <>
                We&rsquo;ll only email you about Arkwright. <Link href="/privacy">Privacy</Link>
              </>
            )}
          </p>
        </>
      )}
    </div>
  );
}
