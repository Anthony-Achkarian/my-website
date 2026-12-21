import type { Metadata } from "next";
import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";
import CartView from "./CartView";

export const metadata: Metadata = {
  title: "Cart",
  robots: { index: false },
};

export default function CartPage() {
  return (
    <>
      <SiteNav />
      <main>
        <CartView />
      </main>
      <SiteFooter />
    </>
  );
}
