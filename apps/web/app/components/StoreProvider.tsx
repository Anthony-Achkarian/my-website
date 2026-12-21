"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { signIn as authSignIn, signOut as authSignOut } from "next-auth/react";
import { MAX_QUANTITY, type CartItem, lineKey, mergeCarts, sanitizeCart } from "../../lib/cart";

type Account = { name: string | null; image: string | null };

type Store = {
  /** True once the cart in this browser has been read. */
  ready: boolean;
  /** True once the account check has finished (and any saved cart is merged in). */
  settled: boolean;
  /** Whether Google sign-in is switched on for the site. */
  authEnabled: boolean;
  user: Account | null;
  items: CartItem[];
  count: number;
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  signIn: (returnTo?: string) => void;
  signOut: () => Promise<void>;
};

const STORAGE_KEY = "ark-cart-v1";
const StoreContext = createContext<Store | null>(null);

function readLocalCart(): CartItem[] {
  try {
    return sanitizeCart(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

/**
 * The cart and the signed-in account for every page. Guests keep their cart in
 * this browser; signed-in people also have it saved to their account, so it
 * follows them to other devices.
 */
export default function StoreProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [settled, setSettled] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(false);
  const [user, setUser] = useState<Account | null>(null);
  /** On once the saved cart is merged in; from then on changes are saved to the account. */
  const [syncing, setSyncing] = useState(false);
  const signingOut = useRef(false);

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
        if (data.user && Array.isArray(data.saved)) {
          setItems((local) => mergeCarts(sanitizeCart(data.saved), local));
          setSyncing(true);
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
    if (!syncing) return;
    const timer = setTimeout(() => {
      if (signingOut.current) return;
      fetch("/api/cart", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
        keepalive: true,
      }).catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [items, syncing]);

  const add = useCallback((item: Omit<CartItem, "quantity">, quantity = 1) => {
    setItems((current) => sanitizeCart([...current, { ...item, quantity }]));
  }, []);

  const setQuantity = useCallback((key: string, quantity: number) => {
    const q = Math.max(1, Math.min(MAX_QUANTITY, Math.floor(quantity)));
    setItems((current) => current.map((item) => (lineKey(item) === key ? { ...item, quantity: q } : item)));
  }, []);

  const remove = useCallback((key: string) => {
    setItems((current) => current.filter((item) => lineKey(item) !== key));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const signIn = useCallback((returnTo?: string) => {
    const target = returnTo ?? window.location.pathname + window.location.search;
    void authSignIn("google", { redirectTo: target.startsWith("/") && !target.startsWith("//") ? target : "/" });
  }, []);

  // The account keeps its saved cart; this browser forgets its copy, so the
  // next person on this computer doesn't see it.
  const signOut = useCallback(async () => {
    signingOut.current = true;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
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
    }),
    [ready, settled, authEnabled, user, items, add, setQuantity, remove, clear, signIn, signOut]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}
