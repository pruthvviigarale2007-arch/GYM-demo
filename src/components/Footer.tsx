import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { CLUB_INFO } from "../data/clubData";

export function Footer() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    setEmail("");
  };

  return (
    <footer className="border-t border-[#F2EFE9]/14 bg-[#0B0B0A] text-[#F2EFE9]">
      <div className="mx-auto max-w-[1440px] px-6 py-20 md:px-12 md:py-24">
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="font-display text-6xl leading-none tracking-[0.1em] md:text-7xl">
              KADRE
            </div>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#8C877E]">
              {CLUB_INFO.tagline}. Built for athletes who measure progress in
              years rather than weeks.
            </p>
            <p className="mt-8 text-[11px] uppercase tracking-[0.2em] text-[#5A564F]">
              {CLUB_INFO.established} · {CLUB_INFO.memberCap}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-7">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8C877E]">
                Navigation
              </div>
              <ul className="mt-5 space-y-3 text-sm">
                <li>
                  <Link to="/programs" className="editorial-link inline-block text-[#D8D3C8] hover:text-[#F2EFE9]">
                    Programs
                  </Link>
                </li>
                <li>
                  <Link to="/trainers" className="editorial-link inline-block text-[#D8D3C8] hover:text-[#F2EFE9]">
                    Coaching Staff
                  </Link>
                </li>
                <li>
                  <Link to="/membership" className="editorial-link inline-block text-[#D8D3C8] hover:text-[#F2EFE9]">
                    Membership
                  </Link>
                </li>
                <li>
                  <Link to="/dashboard" className="editorial-link inline-block text-[#D8D3C8] hover:text-[#F2EFE9]">
                    Member Portal
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8C877E]">
                Gym Timings
              </div>
              <div className="mt-5 space-y-2.5 text-xs text-[#D8D3C8] tabular-nums">
                <p>
                  <span className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                    Mixed Floor
                  </span>
                  5:00 AM – 11:00 AM
                </p>
                <p>
                  <span className="block text-[10px] uppercase tracking-[0.16em] text-[#C85A32]">
                    Ladies Only
                  </span>
                  11:00 AM – 2:00 PM
                </p>
                <p>
                  <span className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                    Mixed Floor
                  </span>
                  4:00 PM – 11:00 PM
                </p>
                <p className="pt-2 text-xs text-[#8C877E]">{CLUB_INFO.email}</p>
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8C877E]">
                Club Dispatch
              </div>
              <p className="mt-5 text-xs leading-relaxed text-[#8C877E]">
                Quarterly intake openings and training notes. No noise.
              </p>
              <form onSubmit={handleSubmit} className="mt-4">
                <div className="flex items-center border-b border-[#F2EFE9]/25 pb-2 focus-within:border-[#C85A32]">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    aria-label="Email address for club dispatch"
                    className="w-full bg-transparent text-xs text-[#F2EFE9] placeholder-[#5A564F] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="ml-2 text-[#F2EFE9] transition-colors hover:text-[#C85A32]"
                    aria-label="Subscribe"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </div>
                {submitted && (
                  <p className="mt-2 text-[11px] text-[#C85A32]">
                    Added to Q1 admissions dispatch.
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-col justify-between gap-4 border-t border-[#F2EFE9]/12 pt-8 text-[11px] uppercase tracking-[0.18em] text-[#5A564F] sm:flex-row">
          <span>© 2026 KADRE Athletic Club LLC</span>
          <div className="flex gap-6">
            <span>Tribeca Flagship</span>
            <span>Club Rules & Standards</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
