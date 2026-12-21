"use client";

import { useState } from "react";
import { useStore } from "../components/StoreProvider";

export default function SignInButton({ next }: { next: string }) {
  const { signIn } = useStore();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="signin-google"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        signIn(next);
      }}
    >
      {busy ? "Opening Google…" : "Continue with Google"}
    </button>
  );
}
