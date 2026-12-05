import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { CLUB_INFO } from "../data/clubData";
import { usePublicSiteData } from "../lib/api";

export function HomePage() {
  const { data } = usePublicSiteData();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [loopFade, setLoopFade] = useState(false);

  const handleVideoTimeUpdate = () => {
    const el = videoRef.current;
    if (!el || !el.duration || Number.isNaN(el.duration)) return;
    const nearEnd = el.duration - el.currentTime < 0.75;
    const nearStart = el.currentTime < 0.45;
    setLoopFade(nearEnd || nearStart);
  };
  const programs = data.programs;
  const strength = programs[0];
  const conditioning = programs[1];
  const mobility = programs[2];
  const coaching = programs[3];
  const extraPrograms = programs.slice(4);

  const highlighted = data.plans.find((p) => p.highlighted) || data.plans[1] || data.plans[0];
  const featuredOffers = data.plans.length <= 3
    ? data.plans
    : [
        data.plans[0],
        highlighted && highlighted.id !== data.plans[0]?.id && highlighted.id !== data.plans[data.plans.length - 1]?.id
          ? highlighted
          : data.plans[Math.floor(data.plans.length / 2)],
        data.plans[data.plans.length - 1],
      ].filter(Boolean);
  const featuredIds = new Set(featuredOffers.map((f) => f.id));
  const additionalOffers = data.plans.filter((p) => !featuredIds.has(p.id));
  const FACILITIES = data.facilities;
  const GYM_TIMINGS = data.gymTimings;
  const TRAINERS = data.trainers;

  return (
    <div className="page-enter">
      {/* 1. HERO — Full-bleed autoplay gym video only, with cinematic fade effect */}
      <section className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-[#0B0B0A] pt-[72px]">
        <div className="absolute inset-0 bg-[#0B0B0A]">
          <video
            ref={videoRef}
            src="/videos/hero-gym.mp4"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            onCanPlay={() => setVideoReady(true)}
            onLoadedData={() => setVideoReady(true)}
            onLoadedMetadata={() => setVideoReady(true)}
            onPlaying={() => setVideoReady(true)}
            onTimeUpdate={handleVideoTimeUpdate}
            style={{
              opacity: videoReady ? (loopFade ? 0.18 : 1) : 0,
              transition: "opacity 900ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="photo-grade absolute inset-0 h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0B0A]/92 via-[#0B0B0A]/58 to-[#0B0B0A]/25" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0B0A] via-transparent to-[#0B0B0A]/60" />
          <div className="pointer-events-none absolute inset-0 bg-[#0B0B0A]/20" />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-6 py-16 md:px-12 md:py-20">
          <div className="max-w-3xl">
            <div className="mb-6 flex items-center gap-4 text-[11px] font-medium uppercase tracking-[0.24em] text-[#D8D3C8]">
              <span className="inline-block h-[1px] w-8 bg-[#C85A32]" />
              <span>Performance Club · {CLUB_INFO.established}</span>
            </div>

            <h1 className="font-display text-[clamp(4.4rem,10.5vw,9.8rem)] leading-[0.86] tracking-[0.01em] text-[#F2EFE9]">
              BUILT FOR
              <br />
              THE LONG
              <br />
              WORK<span className="text-[#C85A32]">.</span>
            </h1>

            <p className="mt-7 max-w-md text-sm leading-relaxed text-[#CFCAC0] md:text-[15px]">
              Strength, cardio conditioning, nutrition architecture, and doctor
              consultations under one roof. Open daily with dedicated Mixed and
              Ladies-Only floor windows.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                to="/membership#apply"
                className="inline-flex items-center gap-3 bg-[#F2EFE9] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#0B0B0A] transition-colors hover:bg-[#C85A32] hover:text-[#0B0B0A]"
              >
                View Membership Offers
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/programs"
                className="inline-flex items-center gap-2.5 border border-[#F2EFE9]/30 px-7 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#F2EFE9] transition-colors hover:border-[#F2EFE9] hover:bg-[#F2EFE9]/8"
              >
                Explore Programs
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Club Information Strip — Exact Gym Timings & Special Offers */}
        <div className="relative z-10 border-t border-[#F2EFE9]/14 bg-[#0B0B0A]/75 backdrop-blur-[2px]">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-4 px-6 py-4 text-[11px] uppercase tracking-[0.18em] text-[#A7A196] md:grid-cols-4 md:px-12">
            {GYM_TIMINGS.map((slot) => (
              <div key={slot.window}>
                <span
                  className={`block text-[9px] ${
                    slot.access === "LADIES ONLY"
                      ? "text-[#C85A32]"
                      : "text-[#5A564F]"
                  }`}
                >
                  {slot.access}
                </span>
                <span className="text-[#F2EFE9] tabular-nums">{slot.window}</span>
              </div>
            ))}
            <div className="justify-self-start md:justify-self-end md:text-right">
              <span className="block text-[9px] text-[#5A564F]">
                Special Membership Offers
              </span>
              <span className="text-[#C85A32] tabular-nums">
                From ₹1,000 / Month
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. EDITORIAL MANIFESTO & 7 CLUB FACILITIES — Bone (#F2EFE9) contrast band */}
      <section className="border-b border-[#0B0B0A]/12 bg-[#F2EFE9] text-[#0B0B0A]">
        <div className="mx-auto max-w-[1440px] px-6 py-24 md:px-12 md:py-32">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#5A564F]">
                <span className="h-1.5 w-1.5 bg-[#C85A32]" />
                <span>01 · Club Facilities</span>
              </div>
              <p className="mt-4 max-w-xs text-xs leading-relaxed text-[#5A564F]">
                Structured around real outcomes: strength, cardio endurance,
                weight gaining, weight loss, nutrition, and clinical oversight.
              </p>
            </div>

            <div className="lg:col-span-8">
              <h2 className="font-display text-4xl leading-[0.94] tracking-[0.015em] text-[#0B0B0A] sm:text-5xl md:text-6xl">
                TRAINING TREATED AS A CRAFT, BACKED BY{" "}
                <span className="highlight-mark">CLINICAL SUPPORT</span>.
              </h2>

              <p className="mt-7 max-w-2xl text-base leading-relaxed text-[#3A3833]">
                Whether your block targets progressive weight gaining, sustained
                fat loss, or athletic conditioning, every member gets access to
                guided floor training, tailored diet planning, and on-site
                doctor consultations.
              </p>

              {/* 7 Core Facilities — Hairline Index with Accent Hover */}
              <div className="mt-12 grid grid-cols-1 border-t border-[#0B0B0A]/15 sm:grid-cols-2">
                {FACILITIES.map((item, idx) => (
                  <div
                    key={item.code}
                    className={`group facility-item border-b border-[#0B0B0A]/15 py-5 pl-3 hover:pl-4 ${
                      idx % 2 === 1 ? "sm:border-l sm:pl-6 sm:hover:pl-7" : "sm:pr-6"
                    }`}
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-semibold uppercase tracking-[0.12em] text-[#0B0B0A] transition-colors group-hover:text-[#C85A32]">
                        {item.name}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C85A32] tabular-nums">
                        {item.code}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5A564F]">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. PROGRAMS — Varied image proportions & asymmetrical editorial positioning */}
      <section className="bg-[#0B0B0A] text-[#F2EFE9]">
        <div className="mx-auto max-w-[1440px] px-6 py-24 md:px-12 md:py-32">
          <div className="flex flex-col justify-between gap-6 border-b border-[#F2EFE9]/14 pb-10 md:flex-row md:items-end">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#8C877E]">
                02 · Training Disciplines
              </div>
              <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[0.02em] md:text-7xl">
                FOUR PILLARS OF OUTPUT
              </h2>
            </div>
            <div className="flex flex-col items-start gap-4 md:items-end">
              <p className="max-w-sm text-sm leading-relaxed text-[#8C877E] md:text-right">
                Structured sessions across Morning Mixed, Midday Ladies-Only,
                and Evening Mixed floor hours.
              </p>
              <Link
                to="/programs"
                className="editorial-link inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium uppercase tracking-[0.18em] text-[#F2EFE9]"
              >
                Full Program Schedule
                <ArrowUpRight className="h-3.5 w-3.5 text-[#C85A32]" />
              </Link>
            </div>
          </div>

          {/* Program 01: Wide 16:9 panoramic block */}
          <div className="mt-16 grid grid-cols-1 items-end gap-10 lg:grid-cols-12">
            <div className="group overflow-hidden lg:col-span-8">
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#131311]">
                <img
                  src={strength.image}
                  alt={strength.title}
                  className="photo-grade photo-grade-zoom h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-4 lg:pb-2">
              <div className="flex items-center justify-between border-b border-[#F2EFE9]/14 pb-3 text-[11px] uppercase tracking-[0.2em] text-[#8C877E]">
                <span className="text-[#C85A32]">{strength.index}</span>
                <span>{strength.cadence} · {strength.ratio}</span>
              </div>
              <h3 className="mt-5 font-display text-4xl leading-none tracking-[0.02em] md:text-5xl">
                {strength.title}
              </h3>
              <p className="mt-2 text-xs font-medium uppercase tracking-[0.16em] text-[#A7A196]">
                {strength.subtitle}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#8C877E]">
                {strength.summary}
              </p>
              <ul className="mt-5 space-y-2 border-t border-[#F2EFE9]/10 pt-4 text-xs text-[#CFCAC0]">
                {strength.protocol.map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1 w-1 shrink-0 bg-[#C85A32]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/programs"
                className="editorial-link mt-6 inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-[#F2EFE9]"
              >
                View Block Schedule
                <ArrowRight className="h-3.5 w-3.5 text-[#C85A32]" />
              </Link>
            </div>
          </div>

          {/* Programs 02 & 03: Staggered 3:4 & 4:5 vertical portraits with generous negative space */}
          <div className="mt-24 grid grid-cols-1 gap-16 lg:mt-32 lg:grid-cols-12 lg:gap-12">
            <div className="group lg:col-span-5">
              <div className="aspect-[3/4] w-full overflow-hidden bg-[#131311]">
                <img
                  src={conditioning.image}
                  alt={conditioning.title}
                  className="photo-grade photo-grade-zoom h-full w-full object-cover"
                />
              </div>
              <div className="mt-6 flex items-center justify-between border-b border-[#F2EFE9]/14 pb-3 text-[11px] uppercase tracking-[0.2em] text-[#8C877E]">
                <span className="text-[#C85A32]">{conditioning.index}</span>
                <span>{conditioning.duration} · {conditioning.ratio}</span>
              </div>
              <h3 className="mt-5 font-display text-4xl leading-none tracking-[0.02em]">
                {conditioning.title}
              </h3>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#8C877E]">
                {conditioning.summary}
              </p>
            </div>

            <div className="group lg:col-span-5 lg:col-start-8 lg:mt-28">
              <div className="aspect-[4/5] w-full overflow-hidden bg-[#131311]">
                <img
                  src={mobility.image}
                  alt={mobility.title}
                  className="photo-grade photo-grade-zoom h-full w-full object-cover"
                />
              </div>
              <div className="mt-6 flex items-center justify-between border-b border-[#F2EFE9]/14 pb-3 text-[11px] uppercase tracking-[0.2em] text-[#8C877E]">
                <span className="text-[#C85A32]">{mobility.index}</span>
                <span>{mobility.duration} · {mobility.ratio}</span>
              </div>
              <h3 className="mt-5 font-display text-4xl leading-none tracking-[0.02em]">
                {mobility.title}
              </h3>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#8C877E]">
                {mobility.summary}
              </p>
            </div>
          </div>

          {/* Program 04: Split 3:2 Personal Training */}
          {coaching && (
            <div className="mt-24 grid grid-cols-1 items-center gap-10 border-t border-[#F2EFE9]/14 pt-16 lg:mt-32 lg:grid-cols-12">
              <div className="order-2 lg:order-1 lg:col-span-5">
                <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#C85A32]">
                  <span>{coaching.index}</span>
                  <span className="h-[1px] w-6 bg-[#C85A32]" />
                  <span className="text-[#8C877E]">{coaching.ratio}</span>
                </div>
                <h3 className="mt-5 font-display text-4xl leading-none tracking-[0.02em] md:text-5xl">
                  {coaching.title}
                </h3>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-[#8C877E]">
                  {coaching.summary}
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link
                    to="/programs"
                    className="border border-[#F2EFE9]/25 px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#F2EFE9] transition-colors hover:border-[#C85A32] hover:bg-[#C85A32] hover:text-[#0B0B0A]"
                  >
                    Inspect Curriculum
                  </Link>
                </div>
              </div>

              <div className="group order-1 overflow-hidden lg:order-2 lg:col-span-7">
                <div className="aspect-[3/2] w-full overflow-hidden bg-[#131311]">
                  <img
                    src={coaching.image}
                    alt={coaching.title}
                    className="photo-grade photo-grade-zoom h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>
          )}

          {extraPrograms.length > 0 && (
            <div className="mt-20 grid grid-cols-1 gap-8 border-t border-[#F2EFE9]/14 pt-14 md:grid-cols-2">
              {extraPrograms.map((extra) => (
                <Link key={extra.id} to="/programs" className="group block border border-[#F2EFE9]/14 p-6 transition-colors hover:border-[#C85A32]">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[#8C877E]">
                    <span className="text-[#C85A32]">{extra.index}</span>
                    <span>{extra.duration} · {extra.difficulty || extra.cadence}</span>
                  </div>
                  <h3 className="mt-4 font-display text-3xl text-[#F2EFE9]">{extra.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#8C877E]">{extra.summary}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. MEMBERSHIP — Special Membership Offers with INR regular vs offer pricing */}
      <section className="bg-[#F2EFE9] text-[#0B0B0A]">
        <div className="mx-auto max-w-[1440px] px-6 py-24 md:px-12 md:py-32">
          <div className="grid grid-cols-1 items-end gap-8 border-b border-[#0B0B0A]/15 pb-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#5A564F]">
                03 · Special Membership Offers
              </div>
              <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[0.02em] md:text-6xl">
                TRANSPARENT DURATION PLANS
              </h2>
            </div>
            <div className="lg:col-span-5 lg:text-right">
              <p className="text-sm leading-relaxed text-[#5A564F]">
                Seasonal offer rates across 1-month to 1-year commitments. All
                plans include Mixed & Ladies-Only floor access.
              </p>
            </div>
          </div>

          {/* 3 Featured Pricing Columns */}
          <div className="mt-12 grid grid-cols-1 border border-[#0B0B0A]/15 lg:grid-cols-3">
            {featuredOffers.map((tier, idx) => {
              const isHighlighted = Boolean(tier.highlighted);
              return (
                <div
                  key={tier.id}
                  className={`group package-tier flex flex-col justify-between p-8 md:p-10 ${
                    idx > 0 ? "border-t border-[#0B0B0A]/15 lg:border-l lg:border-t-0" : ""
                  } ${
                    isHighlighted
                      ? "package-tier-featured bg-[#0B0B0A] text-[#F2EFE9] hover:bg-[#141311]"
                      : "bg-transparent text-[#0B0B0A] hover:bg-[#E7E2D6]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.22em]">
                      <span
                        className={
                          isHighlighted
                            ? "text-[#C85A32]"
                            : "text-[#5A564F] transition-colors group-hover:text-[#C85A32]"
                        }
                      >
                        {tier.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 ${
                          isHighlighted
                            ? "bg-[#C85A32]/15 text-[#C85A32]"
                            : "text-[#5A564F]"
                        }`}
                      >
                        {tier.allocation}
                      </span>
                    </div>

                    <h3 className="mt-6 font-display text-4xl leading-none tracking-[0.02em] transition-transform duration-300 group-hover:translate-x-0.5">
                      {tier.duration}
                    </h3>

                    <div className="mt-7 flex items-baseline gap-3 border-b border-current/15 pb-7">
                      <span
                        className={`font-display text-6xl leading-none tracking-[0.01em] tabular-nums transition-colors duration-300 md:text-7xl ${
                          isHighlighted
                            ? "text-[#F2EFE9] group-hover:text-[#C85A32]"
                            : "text-[#0B0B0A] group-hover:text-[#C85A32]"
                        }`}
                      >
                        {tier.offerPrice}
                      </span>
                      <div className="flex flex-col">
                        <span
                          className={`text-sm line-through tabular-nums ${
                            isHighlighted ? "text-[#8C877E]" : "text-[#5A564F]"
                          }`}
                        >
                          {tier.regularPrice}
                        </span>
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${
                            isHighlighted ? "text-[#C85A32]" : "text-[#5A564F]"
                          }`}
                        >
                          {tier.perMonth}
                        </span>
                      </div>
                    </div>

                    <p
                      className={`mt-6 text-sm leading-relaxed ${
                        isHighlighted ? "text-[#CFCAC0]" : "text-[#3A3833]"
                      }`}
                    >
                      {tier.summary}
                    </p>

                    <ul className="mt-7 space-y-3 text-xs">
                      {tier.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-3">
                          <Check
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              isHighlighted ? "text-[#C85A32]" : "text-[#0B0B0A]"
                            }`}
                          />
                          <span className={isHighlighted ? "text-[#E5E0D5]" : "text-[#2B2925]"}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-10 pt-4">
                    <Link
                      to={`/membership?tier=${tier.id}#apply`}
                      className={`block w-full py-3.5 text-center text-xs font-semibold uppercase tracking-[0.18em] transition-colors ${
                        isHighlighted
                          ? "bg-[#C85A32] text-[#0B0B0A] hover:bg-[#F2EFE9]"
                          : "border border-[#0B0B0A] text-[#0B0B0A] hover:bg-[#0B0B0A] hover:text-[#F2EFE9]"
                      }`}
                    >
                      Claim {tier.duration} Offer
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Compact Hairline Strip for 2, 3, and 4 Month Plans */}
          <div className="mt-8 grid grid-cols-1 border border-[#0B0B0A]/15 sm:grid-cols-3">
            {additionalOffers.map((tier, idx) => (
              <Link
                key={tier.id}
                to={`/membership?tier=${tier.id}#apply`}
                className={`group package-tier flex items-center justify-between p-6 transition-colors duration-300 hover:bg-[#0B0B0A] hover:text-[#F2EFE9] ${
                  idx > 0 ? "border-t border-[#0B0B0A]/15 sm:border-l sm:border-t-0" : ""
                }`}
              >
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A564F] transition-colors group-hover:text-[#8C877E]">
                    {tier.duration}
                  </div>
                  <div className="mt-1 flex items-baseline gap-2.5 tabular-nums">
                    <span className="font-display text-3xl text-[#0B0B0A] transition-colors group-hover:text-[#F2EFE9]">
                      {tier.offerPrice}
                    </span>
                    <span className="text-xs text-[#5A564F] line-through transition-colors group-hover:text-[#8C877E]">
                      {tier.regularPrice}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C85A32] transition-transform duration-300 group-hover:translate-x-1">
                  {tier.savings} →
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-6 flex justify-end">
            <Link
              to="/membership"
              className="editorial-link inline-flex items-center gap-2 whitespace-nowrap text-xs font-semibold uppercase tracking-[0.18em] text-[#0B0B0A]"
            >
              Compare All 6 Offer Durations & Timings
              <ArrowUpRight className="h-3.5 w-3.5 text-[#C85A32]" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. TRAINERS — Authentic portraits, minimal profile layouts, editorial stagger */}
      <section className="bg-[#0B0B0A] text-[#F2EFE9]">
        <div className="mx-auto max-w-[1440px] px-6 py-24 md:px-12 md:py-32">
          <div className="flex flex-col justify-between gap-6 border-b border-[#F2EFE9]/14 pb-10 md:flex-row md:items-end">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#8C877E]">
                04 · Coaching Staff
              </div>
              <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[0.02em] md:text-6xl">
                PRACTITIONERS FIRST
              </h2>
            </div>
            <Link
              to="/trainers"
              className="editorial-link inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium uppercase tracking-[0.18em] text-[#F2EFE9]"
            >
              Meet All Coaches
              <ArrowUpRight className="h-3.5 w-3.5 text-[#C85A32]" />
            </Link>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-12 md:grid-cols-3 md:gap-8 lg:gap-12">
            {TRAINERS.map((trainer, index) => (
              <Link
                key={trainer.id}
                to={`/trainers#${trainer.id}`}
                className={`group block ${index === 1 ? "md:mt-12" : ""}`}
              >
                <div className="aspect-[3/4] w-full overflow-hidden bg-[#131311]">
                  <img
                    src={trainer.image}
                    alt={`${trainer.name} — ${trainer.role}`}
                    className="photo-grade photo-grade-zoom h-full w-full object-cover object-top"
                  />
                </div>
                <div className="mt-5 flex items-baseline justify-between border-b border-[#F2EFE9]/14 pb-3 transition-colors group-hover:border-[#C85A32]">
                  <h3 className="font-display text-3xl leading-none tracking-[0.03em] text-[#F2EFE9] transition-colors group-hover:text-[#C85A32]">
                    {trainer.name}
                  </h3>
                  <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#C85A32]">
                    {trainer.experience}
                  </span>
                </div>
                <div className="mt-3 flex flex-col gap-1">
                  <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#D8D3C8]">
                    {trainer.role}
                  </span>
                  <span className="text-xs text-[#8C877E]">
                    {trainer.specialization}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
