"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Status = "live" | "soon" | "research";
type NavItem = { href: string; label: string; status?: Status };
type MenuId = "products" | "services" | "company";
type Menu = { id: MenuId; label: string; items: NavItem[] };

const STATUS_TEXT: Record<Status, string> = { live: "Live", soon: "Soon", research: "Research" };

const MENUS: Menu[] = [
  {
    id: "products",
    label: "Products",
    items: [
      { href: "/software", label: "ARK Studio" },
      { href: "/robotics", label: "Robotics" },
      { href: "/photonics", label: "Photonic Chips" },
      { href: "/merch", label: "Merch" },
    ],
  },
  {
    id: "services",
    label: "Services",
    // Each service opens the contact form with that service filled in.
    items: [
      { href: "/contact?service=circuit-board-design", label: "Circuit Board Design" },
      { href: "/contact?service=cad-simulation", label: "CAD & Simulation" },
    ],
  },
  {
    id: "company",
    label: "Company",
    items: [
      { href: "/invest", label: "Invest" },
      { href: "/careers", label: "Careers" },
      { href: "/contact", label: "Get in Touch" },
    ],
  },
];

const CLOSED: Record<MenuId, boolean> = { products: false, services: false, company: false };

function StatusBadge({ status }: { status: NavItem["status"] }) {
  if (!status) return null;
  return <span className={`nav-badge nav-badge--${status}`}>{STATUS_TEXT[status]}</span>;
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
  const [openMenu, setOpenMenu] = useState<MenuId | null>(null);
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

  return (
    <header className={`site-nav${scrolled ? " is-scrolled" : ""}${menuOpen ? " is-open" : ""}`}>
      <div className="site-nav-bar">
        <Link href="/" className="site-nav-logo" aria-label="Ark Industries — home">
          <Image src="/logo-mark.png" alt="Ark Industries" width={652} height={261} priority />
        </Link>

        <nav className="site-nav-desktop" aria-label="Primary">
          {MENUS.map((menu, index) => {
            const open = openMenu === menu.id;
            const active = menu.items.some((item) => isActive(item.href));
            const last = index === MENUS.length - 1;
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
                  className={`site-nav-popover${last ? " site-nav-popover--end" : ""}${hasBadges ? "" : " site-nav-popover--compact"}`}
                  id={`site-nav-${menu.id}-menu`}
                  data-open={open ? "true" : "false"}
                >
                  {menu.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`site-nav-popover-item${isActive(item.href) ? " is-active" : ""}`}
                      onClick={() => setOpenMenu(null)}
                    >
                      <span>{item.label}</span>
                      <StatusBadge status={item.status} />
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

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
            const open = mobileOpen[menu.id];
            return (
              <div key={menu.id}>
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
                      >
                        <span>{item.label}</span>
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
