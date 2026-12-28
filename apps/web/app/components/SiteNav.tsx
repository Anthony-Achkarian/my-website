"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "./StoreProvider";

type Status = "live" | "soon" | "research";
type NavItem = { href: string; label: string; status?: Status };
type MenuId = "hardware" | "software" | "services" | "company";
type Menu = { id: MenuId; label: string; items: NavItem[] };
/** Every dropdown on the bar, including the cart menu. */
type OpenId = MenuId | "cart";

const STATUS_TEXT: Record<Status, string> = { live: "Live", soon: "Soon", research: "Research" };

/**
 * What was taken down (Robotics, ARK Studio and the "CAD & Simulation" service
 * link) is kept in git under the tag "all-pages".
 */
const MENUS: Menu[] = [
  {
    id: "hardware",
    label: "Hardware",
    // Our photonic chips are named Axiom, and each version gets the next number.
    items: [{ href: "/photonics", label: "Axiom 1" }],
  },
  {
    id: "software",
    label: "Software",
    // Medical billing software. If it gets its own domain, put the https://
    // address here: it then opens in a new tab, with an arrow after the name.
    items: [{ href: "/arkwright", label: "Arkwright" }],
  },
  {
    id: "services",
    label: "Services",
    // Opens the contact form with this service filled in.
    items: [{ href: "/contact?service=circuit-board-design", label: "Circuit Board Design" }],
  },
  {
    id: "company",
    label: "Company",
    items: [
      { href: "/invest", label: "Invest" },
      { href: "/careers", label: "Careers" },
      { href: "/merch", label: "Merch" },
      { href: "/contact", label: "Contact Us" },
    ],
  },
];

const CLOSED: Record<MenuId, boolean> = { hardware: false, software: false, services: false, company: false };

function StatusBadge({ status }: { status: NavItem["status"] }) {
  if (!status) return null;
  return <span className={`nav-badge nav-badge--${status}`}>{STATUS_TEXT[status]}</span>;
}

function CartIcon() {
  return (
    // The viewBox is cropped to the drawing, so the menu centers under the bag itself. Sized by --bag.
    <svg width="26" height="30.9" viewBox="4 2 16 19" fill="none" aria-hidden="true">
      <path d="M5.5 7.5h13l-1.1 12.5H6.6L5.5 7.5Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M9 7.5V6.5a3 3 0 0 1 6 0v1" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  );
}

const isExternal = (href: string) => href.startsWith("https://");
/** Our other sites open in a new tab, so this one stays open. */
const newTab = (href: string) => (isExternal(href) ? { target: "_blank", rel: "noopener" } : {});

/** A menu link's name, with an arrow when it leads to another site. */
function ItemLabel({ item }: { item: NavItem }) {
  return (
    <span>
      {item.label}
      {isExternal(item.href) && (
        <>
          <svg className="nav-external" width="9" height="9" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <path d="M2 8 8 2M3 2h5v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="sr-only"> (opens in a new tab)</span>
        </>
      )}
    </span>
  );
}

function Caret() {
  return (
    <svg className="nav-caret" width="13" height="13" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function SiteNav() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  /** Which desktop dropdown is open, if any. */
  const [openMenu, setOpenMenu] = useState<OpenId | null>(null);
  const store = useStore();
  /** Which groups are expanded in the mobile sheet. */
  const [mobileOpen, setMobileOpen] = useState<Record<MenuId, boolean>>(CLOSED);
  const [scrolled, setScrolled] = useState(false);
  const [canHover, setCanHover] = useState(false);

  // Hover-to-open only where hovering is a real input, so a tap on a
  // touch device doesn't open and immediately re-close the popover.
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setCanHover(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Any navigation closes every open surface.
  useEffect(() => {
    setMenuOpen(false);
    setOpenMenu(null);
    setMobileOpen(CLOSED);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenMenu(null);
      setMenuOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.(".site-nav-products")) setOpenMenu(null);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  // Hold the page still behind the mobile sheet.
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  const isActive = (href: string) => pathname === href;

  /** One desktop dropdown: a text tab with a column of links under it. */
  const renderMenu = (menu: Menu) => {
    // A category with no pages is just its name: nothing to open or click.
    if (!menu.items.length) {
      return (
        <span key={menu.id} className="site-nav-link is-empty">
          {menu.label}
        </span>
      );
    }
    const open = openMenu === menu.id;
    const active = menu.items.some((item) => isActive(item.href));
    const hasBadges = menu.items.some((item) => item.status);
    return (
      <div
        key={menu.id}
        className="site-nav-products"
        onMouseEnter={canHover ? () => setOpenMenu(menu.id) : undefined}
        onMouseLeave={canHover ? () => setOpenMenu(null) : undefined}
      >
        <button
          type="button"
          className={`site-nav-link site-nav-trigger${active ? " is-active" : ""}`}
          aria-expanded={open}
          aria-controls={`site-nav-${menu.id}-menu`}
          // On a hover device the popover is already open by the time a
          // click lands, so a toggle here would read as "clicking does
          // nothing". Click only ever opens; Escape, outside-click and
          // mouse-leave close it.
          onClick={() => setOpenMenu((current) => (canHover || current !== menu.id ? menu.id : null))}
        >
          {menu.label}
          <Caret />
        </button>

        <div
          className={`site-nav-popover${hasBadges ? "" : " site-nav-popover--compact"}`}
          id={`site-nav-${menu.id}-menu`}
          data-open={open ? "true" : "false"}
        >
          {menu.items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`site-nav-popover-item${isActive(item.href) ? " is-active" : ""}`}
              onClick={() => setOpenMenu(null)}
              {...newTab(item.href)}
            >
              <ItemLabel item={item} />
              <StatusBadge status={item.status} />
            </Link>
          ))}
        </div>
      </div>
    );
  };

  /**
   * The bag icon opens a menu instead of going anywhere: the cart, then Sign in,
   * or (signed in) Cart, Orders, Account and Sign out. Hover opens it; on phones a tap does.
   */
  const renderCartMenu = () => {
    const open = openMenu === "cart";
    const { count, user } = store;
    return (
      <div
        className="site-nav-products"
        onMouseEnter={canHover ? () => setOpenMenu("cart") : undefined}
        onMouseLeave={canHover ? () => setOpenMenu(null) : undefined}
        // Its menu is centered under the bag (see .site-nav-popover--cart).
        data-menu="cart"
      >
        <button
          type="button"
          className={`site-nav-link site-nav-trigger site-nav-cart${pathname === "/cart" || pathname.startsWith("/account") ? " is-active" : ""}`}
          aria-expanded={open}
          aria-controls="site-nav-cart-menu"
          aria-label={`Cart and account, ${count} item${count === 1 ? "" : "s"} in cart`}
          onClick={() => setOpenMenu((current) => (canHover || current !== "cart" ? "cart" : null))}
        >
          <CartIcon />
          {count > 0 && (
            <span className="site-nav-cart-count" aria-hidden="true">
              {count}
            </span>
          )}
        </button>
        <div className="site-nav-popover site-nav-popover--cart" id="site-nav-cart-menu" data-open={open ? "true" : "false"}>
          {/* Signed-out visitors with an empty cart just see "Sign in". */}
          {(user || count > 0) && (
            <Link
              href="/cart"
              className={`site-nav-popover-item${isActive("/cart") ? " is-active" : ""}`}
              onClick={() => setOpenMenu(null)}
            >
              <span>Cart</span>
            </Link>
          )}
          {user ? (
            <>
              <Link
                href="/account/orders"
                className={`site-nav-popover-item${isActive("/account/orders") ? " is-active" : ""}`}
                onClick={() => setOpenMenu(null)}
              >
                <span>Orders</span>
              </Link>
              <Link
                href="/account"
                className={`site-nav-popover-item${isActive("/account") ? " is-active" : ""}`}
                onClick={() => setOpenMenu(null)}
              >
                <span>Account</span>
              </Link>
              <button
                type="button"
                className="site-nav-popover-item"
                onClick={() => {
                  setOpenMenu(null);
                  void store.signOut();
                }}
              >
                <span>Sign out</span>
              </button>
            </>
          ) : (
            // Until a way to sign in is set up, that page says accounts are coming soon.
            <Link
              href={`/signin?next=${encodeURIComponent(pathname)}`}
              className="site-nav-popover-item"
              onClick={() => setOpenMenu(null)}
            >
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </div>
    );
  };

  return (
    <header className={`site-nav${scrolled ? " is-scrolled" : ""}${menuOpen ? " is-open" : ""}`}>
      <div className="site-nav-bar">
        <Link href="/" className="site-nav-logo" aria-label="Ark Industries — home">
          <Image src="/ark/logo.svg" alt="Ark Industries" width={600} height={227} priority />
        </Link>

        <nav className="site-nav-desktop" aria-label="Primary">
          {MENUS.map((menu) => renderMenu(menu))}
        </nav>

        {/* Right edge: the bag (on phones, next to the menu button). */}
        <div className="site-nav-end">{renderCartMenu()}</div>

        <button
          type="button"
          className="site-nav-toggle"
          aria-expanded={menuOpen}
          aria-controls="site-nav-sheet"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="site-nav-toggle-bars" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>
      </div>

      <div className="site-nav-sheet" id="site-nav-sheet" data-open={menuOpen ? "true" : "false"}>
        <nav className="site-nav-sheet-inner" aria-label="Mobile">
          {MENUS.map((menu) => {
            if (!menu.items.length) {
              return (
                <div key={menu.id} className="site-nav-sheet-group">
                  <span className="site-nav-sheet-disclosure is-empty">{menu.label}</span>
                </div>
              );
            }
            const open = mobileOpen[menu.id];
            return (
              <div key={menu.id} className="site-nav-sheet-group">
                <button
                  type="button"
                  className={`site-nav-sheet-disclosure${open ? " is-open" : ""}`}
                  aria-expanded={open}
                  aria-controls={`site-nav-sheet-${menu.id}`}
                  onClick={() => setMobileOpen((state) => ({ ...state, [menu.id]: !state[menu.id] }))}
                >
                  {menu.label}
                  <Caret />
                </button>

                <div className="site-nav-sheet-products" id={`site-nav-sheet-${menu.id}`} data-open={open ? "true" : "false"}>
                  {/* Single child: the 0fr -> 1fr grid collapse needs one row to animate. */}
                  <div className="site-nav-sheet-products-list">
                    {menu.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`site-nav-sheet-sublink${isActive(item.href) ? " is-active" : ""}`}
                        tabIndex={open ? undefined : -1}
                        aria-hidden={open ? undefined : true}
                        {...newTab(item.href)}
                      >
                        <ItemLabel item={item} />
                        <StatusBadge status={item.status} />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
