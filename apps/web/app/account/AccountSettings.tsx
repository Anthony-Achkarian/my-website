"use client";

import { useState } from "react";
import { useStore } from "../components/StoreProvider";
import { removeAccount, saveName } from "./actions";

/** The profile photo from Google or X, or the person's first letter. */
export function Avatar({ image, label }: { image: string | null; label: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="account-avatar" aria-hidden="true">
      {image && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        label.charAt(0).toUpperCase()
      )}
    </span>
  );
}

export function NameForm({ name }: { name: string | null }) {
  const store = useStore();
  const [value, setValue] = useState(name ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");

  return (
    <form
      className="account-name"
      onSubmit={async (e) => {
        e.preventDefault();
        setStatus("saving");
        const saved = await saveName(value).catch(() => undefined);
        if (saved) {
          setValue(saved.name ?? "");
          store.setName(saved.name);
        }
        setStatus(saved ? "saved" : "failed");
      }}
    >
      <label htmlFor="account-name">Name</label>
      <div>
        <input
          id="account-name"
          type="text"
          autoComplete="name"
          maxLength={80}
          placeholder="Your name"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setStatus("idle");
          }}
        />
        <button type="submit" className="btn-secondary" disabled={status === "saving"}>
          {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : "Save"}
        </button>
      </div>
      {status === "failed" && (
        <p className="signin-error" role="alert">
          Your name couldn&apos;t be saved. Please try again.
        </p>
      )}
    </form>
  );
}

export function AccountExit() {
  const store = useStore();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (asking) {
    return (
      <div className="account-delete" role="group" aria-label="Delete account">
        <p>
          This deletes your profile and saved cart for good. Records of past orders are kept, for shipping, refunds and
          taxes.
        </p>
        {failed && (
          <p className="signin-error" role="alert">
            Your account couldn&apos;t be deleted. Please try again.
          </p>
        )}
        <div className="account-exit">
          <button
            type="button"
            className="btn-secondary account-delete-yes"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setFailed(false);
              if (await removeAccount().catch(() => false)) {
                await store.signOut();
              } else {
                setFailed(true);
                setBusy(false);
              }
            }}
          >
            {busy ? "Deleting…" : "Delete my account"}
          </button>
          <button type="button" className="account-link" disabled={busy} onClick={() => setAsking(false)}>
            Keep it
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="account-exit">
      <button type="button" className="btn-secondary" onClick={() => void store.signOut()}>
        Sign out
      </button>
      <button type="button" className="account-link" onClick={() => setAsking(true)}>
        Delete account
      </button>
    </div>
  );
}
