"use client";

import { useEffect } from "react";
import { useStore } from "../../components/StoreProvider";

/**
 * After a paid checkout (Stripe sends the buyer back with a session id), empty
 * the cart. Waits for the account check, so a saved cart is emptied too rather
 * than merged back in afterwards.
 */
export default function ClearCart() {
  const { settled, clear } = useStore();
  useEffect(() => {
    if (settled && new URLSearchParams(window.location.search).has("session_id")) clear();
  }, [settled, clear]);
  return null;
}
