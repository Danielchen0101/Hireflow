"use client";

import type { CSSProperties, MouseEvent } from "react";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const publicLinks = [
  { href: "/", label: "Home", sectionId: "home" },
  { href: "/#features", label: "Features", sectionId: "features" },
  { href: "/#how-it-works", label: "How it works", sectionId: "how-it-works" },
  { href: "/#markets", label: "Markets", sectionId: "markets" },
  { href: "/#faq", label: "FAQ", sectionId: "faq" },
];

const appLinks = [
  { href: "/dashboard", label: "Dashboard", match: "/dashboard" },
  { href: "/jobs", label: "Job Markets", match: "/jobs" },
  { href: "/applications", label: "Applications", match: "/applications" },
  { href: "/profile", label: "Profile", match: "/profile" },
  { href: "/settings", label: "Settings", match: "/settings" },
];

const authenticatedRoutePrefixes = [
  "/app",
  "/dashboard",
  "/jobs",
  "/applications",
  "/profile",
  "/settings",
  "/onboarding",
];

type PillStyle = Pick<CSSProperties, "height" | "opacity" | "transform" | "width">;

export function SiteNav() {
  const pathname = usePathname();
  const isAuthenticatedRoute = authenticatedRoutePrefixes.some((prefix) => pathname.startsWith(prefix));

  if (isAuthenticatedRoute) {
    return <AuthenticatedNav pathname={pathname} />;
  }

  return <PublicNav pathname={pathname} />;
}

function AuthenticatedNav({ pathname }: { pathname: string }) {
  return (
    <header className="border-b border-white/10 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-3 px-5 py-3.5 sm:px-6 sm:py-4 lg:px-8">
        <Link href="/dashboard" className="justify-self-start text-lg font-semibold tracking-tight text-white sm:text-xl">
          JobPilot
        </Link>

        <nav className="order-3 col-span-3 flex max-w-full justify-self-center overflow-x-auto rounded-full border border-teal-200/10 bg-slate-900/80 p-1 text-xs font-medium text-slate-300 shadow-lg shadow-slate-950/25 sm:text-sm md:order-none md:col-span-1">
          {appLinks.map((link) => {
            const isActive =
              pathname === link.match ||
              pathname.startsWith(`${link.match}/`) ||
              (link.match === "/profile" && pathname.startsWith("/onboarding"));

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`shrink-0 rounded-full px-3 py-1.5 transition-colors sm:px-3.5 ${
                  isActive
                    ? "bg-white/[0.12] text-white shadow-[0_0_24px_rgba(45,212,191,0.12)]"
                    : "text-slate-300 hover:bg-white/[0.06] hover:text-teal-100"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="justify-self-end rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 sm:px-4 sm:text-sm">
          Workspace
        </div>
      </div>
    </header>
  );
}

function PublicNav({ pathname }: { pathname: string }) {
  const [activeSection, setActiveSection] = useState("home");
  const [pillStyle, setPillStyle] = useState<PillStyle>({ opacity: 0 });
  const navRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  useEffect(() => {
    if (pathname !== "/") {
      setPillStyle({ opacity: 0 });
      return;
    }

    const updateActiveSection = () => {
      let currentSection = "home";

      for (const link of publicLinks) {
        const section = document.getElementById(link.sectionId);

        if (section && section.getBoundingClientRect().top <= 150) {
          currentSection = link.sectionId;
        }
      }

      setActiveSection(currentSection);
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);

    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, [pathname]);

  useEffect(() => {
    const updatePill = () => {
      const activeLink = linkRefs.current[activeSection];
      const nav = navRef.current;

      if (!activeLink || !nav || pathname !== "/") {
        setPillStyle({ opacity: 0 });
        return;
      }

      setPillStyle({
        height: activeLink.offsetHeight,
        opacity: 1,
        transform: `translate(${activeLink.offsetLeft}px, ${activeLink.offsetTop}px)`,
        width: activeLink.offsetWidth,
      });
    };

    updatePill();
    window.addEventListener("resize", updatePill);

    return () => window.removeEventListener("resize", updatePill);
  }, [activeSection, pathname]);

  function handlePublicNavClick(event: MouseEvent<HTMLAnchorElement>, sectionId: string, href: string) {
    if (pathname !== "/") {
      return;
    }

    event.preventDefault();
    setActiveSection(sectionId);

    if (sectionId === "home") {
      window.history.pushState(null, "", "/");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.pushState(null, "", href);
  }

  return (
    <header className="border-b border-white/10 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-3 px-5 py-3.5 sm:px-6 sm:py-4 lg:px-8">
        <Link href="/" className="justify-self-start text-lg font-semibold tracking-tight text-white sm:text-xl">
          JobPilot
        </Link>

        <nav
          ref={navRef}
          className="relative order-3 col-span-3 flex max-w-full justify-self-center overflow-x-auto rounded-full border border-white/10 bg-white/[0.04] p-1 text-xs font-medium text-slate-300 shadow-lg shadow-slate-950/20 sm:text-sm md:order-none md:col-span-1"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 rounded-full border border-teal-200/20 bg-white/[0.12] shadow-[0_0_24px_rgba(45,212,191,0.14)] transition-[transform,width,height,opacity] duration-300 ease-out"
            style={pillStyle}
          />
          {publicLinks.map((link) => {
            const isActive = pathname === "/" && activeSection === link.sectionId;

            return (
              <Link
                key={link.href}
                ref={(element) => {
                  linkRefs.current[link.sectionId] = element;
                }}
                href={link.href}
                onClick={(event) => handlePublicNavClick(event, link.sectionId, link.href)}
                className={`relative z-10 shrink-0 rounded-full px-3 py-1.5 transition-colors sm:px-3.5 ${
                  isActive ? "text-white" : "text-slate-300 hover:bg-white/[0.06] hover:text-teal-100"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 justify-self-end text-xs font-semibold sm:gap-3 sm:text-sm">
          <Link
            href="/login?next=/dashboard"
            className="rounded-full border border-white/15 px-3 py-2 text-slate-100 hover:border-teal-200/60 hover:bg-white/10 sm:px-4"
          >
            Login
          </Link>
          <Link
            href="/login?mode=sign-up&next=/dashboard"
            className="rounded-full bg-teal-300 px-3 py-2 text-slate-950 shadow-lg shadow-teal-500/20 hover:bg-teal-200 sm:px-4"
          >
            Try it now
          </Link>
        </div>
      </div>
    </header>
  );
}
