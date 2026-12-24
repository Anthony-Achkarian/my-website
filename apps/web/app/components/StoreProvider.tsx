"use client";

import { useRouter } from "next/navigation";
import { signOut as authSignOut } from "next-auth/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MAX_QUANTITY, type CartItem, lineKey, mergeCarts, sanitizeCart } from "../../lib/cart";

type StoreAccount = { id: string; name: string | null };

type Store = {
  /** True once the cart in this browser has been read. */
  ready: boolean;
  /** True once the account check has finished (and any saved cart is merged in). */
  settled: boolean;
  /** Whether any way to sign in is switched on. */
  authEnabled: boolean;
  user: StoreAccount | null;
  items: CartItem[];
  count: number;
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Opens the sign-in page; afterwards the person lands back where they were. */
  signIn: (returnTo?: string) => void;
  signOut: () => Promise<void>;
  /** Shows a new name right away, after it was saved on the account page. */
  setName: (name: string | null) => void;
};

const STORAGE_KEY = "ark-cart-v1";
/** The account this browser's cart was last saved to, while the two are the same. */
const SAVED_TO_KEY = "ark-cart-saved-to";
const StoreContext = createContext<Store | null>(null);

function readLocalCart(): CartItem[] {
  try {
    return sanitizeCart(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

/** Remembers (or, with null, forgets) that this browser's cart matches the one saved to an account. */
function markSavedTo(userId: string | null) {
  try {
    if (userId) localStorage.setItem(SAVED_TO_KEY, userId);
    else localStorage.removeItem(SAVED_TO_KEY);
  } catch {
    // Private mode: carts are merged on the next visit, so nothing is lost.
  }
}

function savedTo(): string | null {
  try {
    return localStorage.getItem(SAVED_TO_KEY);
  } catch {
    return null;
  }
}

/**
 * The cart and the signed-in account for every page. Guests keep their cart in
 * this browser; signed-in people also have it saved to their account, so it
 * follows them to other devices.
 *
 * Right after signing in, the browser's cart and the saved one are merged. From
 * then on the saved one counts, so something removed on a phone doesn't come
 * back from a copy left on a laptop.
 */
export default function StoreProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [settled, setSettled] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(false);
  const [user, setUser] = useState<StoreAccount | null>(null);
  /** The account that changes are saved to; set once its saved cart has been read. */
  const [syncingTo, setSyncingTo] = useState<string | null>(null);
  /** The cart as the account last had it, to skip saves that change nothing. */
  const lastSaved = useRef("");
  /** Sends a change that is still waiting, for when the page is closed right after it. */
  const flush = useRef<(() => void) | null>(null);
  /** Whether the cart was changed before the saved one arrived. */
  const changedEarly = useRef(false);
  const signingOut = useRef(false);
  const router = useRouter();

  useEffect(() => {
    setItems(readLocalCart());
    setReady(true);

    let cancelled = false;
    fetch("/api/cart", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setAuthEnabled(Boolean(data.authEnabled));
        setUser(data.user ?? null);
        if (!data.user) {
          markSavedTo(null);
        } else if (Array.isArray(data.saved)) {
          const saved = sanitizeCart(data.saved);
          const upToDate = savedTo() === data.user.id && !changedEarly.current;
          lastSaved.current = JSON.stringify(saved);
          setItems((local) => (upToDate ? saved : mergeCarts(saved, local)));
          setSyncingTo(data.user.id);
          markSavedTo(data.user.id);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSettled(true);
      });

    // Another tab changed the cart.
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setItems(readLocalCart());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!ready || signingOut.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Private mode or full storage: the cart still works for this visit.
    }
  }, [items, ready]);

  useEffect(() => {
    const cart = JSON.stringify(items);
    if (!syncingTo || cart === lastSaved.current) return;
    markSavedTo(null);
    const save = () => {
      flush.current = null;
      if (signingOut.current) return;
      lastSaved.current = cart;
      fetch("/api/cart", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
        keepalive: true,
      })
        .then((res) => res.ok)
        .catch(() => false)
        .then((saved) => {
          if (lastSaved.current !== cart) return; // A newer change is on its way.
          if (saved) markSavedTo(syncingTo);
          else lastSaved.current = "";
        });
    };
    flush.current = save;
    const timer = setTimeout(save, 400);
    return () => {
      clearTimeout(timer);
      flush.current = null;
    };
  }, [items, syncingTo]);

  useEffect(() => {
    const onHide = () => flush.current?.();
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, []);

  const add = useCallback((item: Omit<CartItem, "quantity">, quantity = 1) => {
    changedEarly.current = true;
    setItems((current) => sanitizeCart([...current, { ...item, quantity }]));
  }, []);

  const setQuantity = useCallback((key: string, quantity: number) => {
    const q = Math.max(1, Math.min(MAX_QUANTITY, Math.floor(quantity)));
    changedEarly.current = true;
    setItems((current) => current.map((item) => (lineKey(item) === key ? { ...item, quantity: q } : item)));
  }, []);

  const remove = useCallback((key: string) => {
    setItems((current) => current.filter((item) => lineKey(item) !== key));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const signIn = useCallback(
    (returnTo?: string) => {
      const target = returnTo ?? window.location.pathname + window.location.search;
      router.push(`/signin?next=${encodeURIComponent(target)}`);
    },
    [router]
  );

  const setName = useCallback((name: string | null) => {
    setUser((current) => current && { ...current, name });
  }, []);

  // The account keeps its saved cart; this browser forgets its copy, so the
  // next person on this computer doesn't see it.
  const signOut = useCallback(async () => {
    flush.current?.();
    signingOut.current = true;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    markSavedTo(null);
    await authSignOut({ redirect: false });
    window.location.assign("/");
  }, []);

  const value = useMemo<Store>(
    () => ({
      ready,
      settled,
      authEnabled,
      user,
      items,
      count: items.reduce((sum, item) => sum + item.quantity, 0),
      add,
      setQuantity,
      remove,
      clear,
      signIn,
      signOut,
      setName,
    }),
    [ready, settled, authEnabled, user, items, add, setQuantity, remove, clear, signIn, signOut, setName]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}
