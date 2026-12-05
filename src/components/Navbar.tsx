import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { label: "Programs", to: "/programs" },
  { label: "Trainers", to: "/trainers" },
  { label: "Membership", to: "/membership" },
  { label: "Dashboard", to: "/dashboard" },
];

export function Navbar() {
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isHome = pathname === "/";

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      setScrolled(y > 32);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const navBackground =
    isHome && !scrolled && !mobileOpen
      ? "bg-gradient-to-b from-[#0B0B0A]/85 to-transparent border-transparent"
      : "bg-[#0B0B0A] border-[#F2EFE9]/14";

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 h-[72px] border-b transition-colors duration-300 ${navBackground}`}
      >
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-6 md:px-12">
          <Link
            to="/"
            className="flex items-baseline gap-3 text-[#F2EFE9] transition-opacity hover:opacity-80"
          >
            <span className="font-display text-[28px] leading-none tracking-[0.14em]">
              KADRE
            </span>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.22em] text-[#8C877E] sm:inline">
              Tribeca · NY
            </span>
          </Link>

          <nav className="hidden items-center gap-9 md:flex" aria-label="Main navigation">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  data-active={active}
                  className={`editorial-link text-xs font-medium uppercase tracking-[0.16em] transition-colors ${
                    active ? "text-[#F2EFE9]" : "text-[#A7A196] hover:text-[#F2EFE9]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/membership#apply"
              className="border border-[#F2EFE9]/25 bg-transparent px-4 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F2EFE9] transition-colors hover:border-[#C85A32] hover:bg-[#C85A32] hover:text-[#0B0B0A]"
            >
              Join Club
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-10 w-10 items-center justify-center border border-[#F2EFE9]/20 text-[#F2EFE9] md:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-between bg-[#0B0B0A] px-6 pb-10 pt-24 md:hidden">
          <nav className="flex flex-col border-t border-[#F2EFE9]/14" aria-label="Mobile navigation">
            <Link
              to="/"
              className="border-b border-[#F2EFE9]/14 py-5 font-display text-4xl tracking-[0.04em] text-[#F2EFE9]"
            >
              Home
            </Link>
            {NAV_LINKS.map((item, idx) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-baseline justify-between border-b border-[#F2EFE9]/14 py-5"
              >
                <span className="font-display text-4xl tracking-[0.04em] text-[#F2EFE9]">
                  {item.label}
                </span>
                <span className="text-xs tracking-[0.2em] text-[#8C877E]">
                  0{idx + 1}
                </span>
              </Link>
            ))}
          </nav>

          <div className="space-y-4">
            <Link
              to="/membership#apply"
              className="block w-full bg-[#C85A32] py-3.5 text-center text-xs font-semibold uppercase tracking-[0.18em] text-[#0B0B0A]"
            >
              Apply for Membership
            </Link>
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-[#8C877E]">
              <span>5:00 AM – 11:00 PM</span>
              <span className="text-[#C85A32]">11–2 PM Ladies Only</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
