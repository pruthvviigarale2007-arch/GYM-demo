import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Minus, Plus } from "lucide-react";
import { apiFetch, usePublicSiteData } from "../lib/api";

const STANDARDS_FAQ = [
  {
    q: "How do the Mixed and Ladies Only gym timings work?",
    a: "The floor operates daily from 5:00 AM – 11:00 AM (Mixed), transitions to an exclusive Ladies Only training window from 11:00 AM – 2:00 PM with female coaching oversight, and reopens for Mixed training from 4:00 PM – 11:00 PM.",
  },
  {
    q: "Are Diet & Nutrition and Doctor Consultation included in the membership?",
    a: "General Training, Cardio Training, Weight Gaining, and Weight Loss floor programs are included across all plans. Multi-month offers (3 Months, 6 Months, and 1 Year) include structured Diet & Nutrition plans and scheduled Doctor Consultation screenings.",
  },
  {
    q: "Can I upgrade from a 1 Month offer to 6 Months or 1 Year later?",
    a: "Yes. Members on the 1 Month (₹1,000) or 2 Months (₹1,800) plan can roll into the 6 Months (₹5,000) or 1 Year (₹8,999) offer within their first 14 days by paying only the difference.",
  },
  {
    q: "Is Personal Training available separately?",
    a: "Yes. Dedicated 1:1 Personal Training blocks can be added to any duration plan across both Mixed and Ladies Only hours.",
  },
];

export function MembershipPage() {
  const { data } = usePublicSiteData();
  const MEMBERSHIP_OFFERS = data.plans;
  const FACILITIES = data.facilities;
  const GYM_TIMINGS = data.gymTimings;

  const [searchParams] = useSearchParams();
  const initialTier = searchParams.get("tier") || "6-months";
  const [selectedTier, setSelectedTier] = useState(initialTier);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [applicant, setApplicant] = useState({
    name: "",
    email: "",
    phone: "",
    schedule: "5:00 AM – 11:00 AM (Mixed)",
  });
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (MEMBERSHIP_OFFERS.length > 0 && !MEMBERSHIP_OFFERS.some((o) => o.id === selectedTier)) {
      const highlighted = MEMBERSHIP_OFFERS.find((o) => o.highlighted) || MEMBERSHIP_OFFERS[0];
      setSelectedTier(highlighted.id);
    }
  }, [MEMBERSHIP_OFFERS, selectedTier]);

  const highlighted = MEMBERSHIP_OFFERS.find((o) => o.highlighted);
  const featuredOffers = MEMBERSHIP_OFFERS.length <= 3
    ? MEMBERSHIP_OFFERS
    : [
        MEMBERSHIP_OFFERS[0],
        highlighted && highlighted.id !== MEMBERSHIP_OFFERS[0]?.id && highlighted.id !== MEMBERSHIP_OFFERS[MEMBERSHIP_OFFERS.length - 1]?.id
          ? highlighted
          : MEMBERSHIP_OFFERS[Math.floor(MEMBERSHIP_OFFERS.length / 2)],
        MEMBERSHIP_OFFERS[MEMBERSHIP_OFFERS.length - 1],
      ].filter(Boolean);

  const selectedPlanObj =
    MEMBERSHIP_OFFERS.find((o) => o.id === selectedTier) ||
    MEMBERSHIP_OFFERS[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!applicant.name.trim() || !applicant.email.trim()) return;
    try {
      await apiFetch("/api/public/inquiries", {
        method: "POST",
        body: JSON.stringify({
          type: "membership",
          name: applicant.name,
          email: applicant.email,
          phone: applicant.phone,
          targetSelection: selectedPlanObj?.id || selectedTier,
          timingWindow: applicant.schedule,
        }),
      });
      setSubmitted(true);
    } catch {
      setSubmitted(true);
    }
  };

  return (
    <div className="page-enter pt-[72px]">
      {/* Header */}
      <section className="border-b border-[#F2EFE9]/14 bg-[#0B0B0A] text-[#F2EFE9]">
        <div className="mx-auto max-w-[1440px] px-6 py-20 md:px-12 md:py-24">
          <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C85A32]">
                <span className="h-[1px] w-6 bg-[#C85A32]" />
                <span>Special Membership Offers</span>
              </div>
              <h1 className="mt-4 font-display text-6xl leading-[0.88] tracking-[0.02em] sm:text-7xl md:text-8xl">
                MEMBERSHIP & TIMINGS
              </h1>
            </div>
            <div className="lg:col-span-4">
              <p className="text-sm leading-relaxed text-[#8C877E]">
                Direct seasonal offer rates from 1 Month (₹1,000) to 1 Year
                (₹8,999), with dedicated Mixed and Ladies-Only training hours.
              </p>
            </div>
          </div>

          {/* Gym Timings Architectural Strip */}
          <div className="mt-14 grid grid-cols-1 border border-[#F2EFE9]/16 md:grid-cols-3">
            {GYM_TIMINGS.map((slot, idx) => {
              const isLadies = slot.access === "LADIES ONLY";
              return (
                <div
                  key={slot.window}
                  className={`group relative p-6 transition-colors duration-300 md:p-8 ${
                    idx > 0
                      ? "border-t border-[#F2EFE9]/16 md:border-l md:border-t-0"
                      : ""
                  } ${
                    isLadies
                      ? "bg-[#131311] border-t-[2px] border-t-[#C85A32] hover:bg-[#191816]"
                      : "bg-transparent hover:bg-[#131311]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-[0.22em] transition-colors ${
                        isLadies
                          ? "text-[#C85A32]"
                          : "text-[#8C877E] group-hover:text-[#F2EFE9]"
                      }`}
                    >
                      {slot.access}
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.18em] text-[#5A564F]">
                      Daily Window 0{idx + 1}
                    </span>
                  </div>
                  <div className="mt-4 font-display text-3xl leading-none tracking-[0.02em] tabular-nums text-[#F2EFE9] transition-colors group-hover:text-[#C85A32] md:text-4xl">
                    {slot.window}
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#8C877E]">
                    {slot.note}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured 3-Column Comparison + Complete 6-Duration Offer Ledger */}
      <section className="bg-[#F2EFE9] text-[#0B0B0A]">
        <div className="mx-auto max-w-[1440px] px-6 py-20 md:px-12 md:py-28">
          <div className="flex flex-col justify-between gap-4 border-b border-[#0B0B0A]/15 pb-8 sm:flex-row sm:items-end">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#5A564F]">
                Featured Commitments
              </div>
              <h2 className="mt-2 font-display text-4xl leading-none tracking-[0.02em] md:text-5xl">
                CORE DURATION TIERS
              </h2>
            </div>
            <span className="text-xs uppercase tracking-[0.16em] text-[#5A564F]">
              All prices inclusive · No hidden fees
            </span>
          </div>

          <div className="mt-10 grid grid-cols-1 border border-[#0B0B0A]/15 lg:grid-cols-3">
            {featuredOffers.map((tier, idx) => {
              const isHighlighted = Boolean(tier.highlighted);
              return (
                <div
                  key={tier.id}
                  className={`group package-tier flex flex-col justify-between p-8 md:p-10 ${
                    idx > 0
                      ? "border-t border-[#0B0B0A]/15 lg:border-l lg:border-t-0"
                      : ""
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
                        className={`font-display text-6xl leading-none tabular-nums transition-colors duration-300 md:text-7xl ${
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
                          <span
                            className={
                              isHighlighted ? "text-[#E5E0D5]" : "text-[#2B2925]"
                            }
                          >
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-10 pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTier(tier.id);
                        setSubmitted(false);
                        document
                          .getElementById("apply")
                          ?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className={`w-full py-3.5 text-center text-xs font-semibold uppercase tracking-[0.18em] transition-all duration-300 ${
                        isHighlighted
                          ? "bg-[#C85A32] text-[#0B0B0A] hover:bg-[#F2EFE9] hover:shadow-[0_0_24px_rgba(200,90,50,0.45)]"
                          : "border border-[#0B0B0A] text-[#0B0B0A] hover:bg-[#0B0B0A] hover:text-[#F2EFE9] hover:shadow-[0_0_20px_rgba(200,90,50,0.3)]"
                      }`}
                    >
                      Select {tier.duration} ({tier.offerPrice})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Complete 6-Duration Offer Schedule */}
          <div className="mt-20">
            <div className="flex flex-col justify-between gap-4 border-b border-[#0B0B0A]/15 pb-6 sm:flex-row sm:items-end">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C85A32]">
                  Complete Rate Sheet
                </div>
                <h2 className="mt-2 font-display text-4xl leading-none tracking-[0.02em] md:text-5xl">
                  ALL SPECIAL MEMBERSHIP OFFERS
                </h2>
              </div>
              <span className="text-xs text-[#5A564F]">
                Select any duration below to pre-fill your onboarding request.
              </span>
            </div>

            {/* Mobile Offer List */}
            <div className="divide-y divide-[#0B0B0A]/14 md:hidden">
              {MEMBERSHIP_OFFERS.map((offer) => (
                <div key={`mob-${offer.id}`} className="py-5">
                  <div className="flex items-baseline justify-between">
                    <span className="font-display text-3xl text-[#0B0B0A]">
                      {offer.duration}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C85A32]">
                      {offer.savings}
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <div className="flex items-baseline gap-3 tabular-nums">
                      <span className="font-display text-4xl text-[#0B0B0A]">
                        {offer.offerPrice}
                      </span>
                      <span className="text-sm text-[#5A564F] line-through">
                        {offer.regularPrice}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTier(offer.id);
                        setSubmitted(false);
                        document
                          .getElementById("apply")
                          ?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="border border-[#0B0B0A] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#0B0B0A]"
                    >
                      Select
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Offer Ledger */}
            <div className="hidden md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#0B0B0A]/15 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A564F]">
                    <th className="py-4 pr-4">Duration</th>
                    <th className="py-4 pr-4">Regular</th>
                    <th className="py-4 pr-4">Offer Rate</th>
                    <th className="py-4 pr-4">Effective Monthly</th>
                    <th className="py-4 pr-4">Savings</th>
                    <th className="py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0B0B0A]/12">
                  {MEMBERSHIP_OFFERS.map((offer) => {
                    const isSelected = selectedTier === offer.id;
                    return (
                      <tr
                        key={offer.id}
                        className={`group cursor-pointer border-l-2 transition-all duration-200 ${
                          isSelected
                            ? "border-l-[#C85A32] bg-[#0B0B0A] text-[#F2EFE9] shadow-[0_0_24px_rgba(200,90,50,0.22)]"
                            : "border-l-transparent hover:border-l-[#C85A32] hover:bg-[#0B0B0A]/[0.05] hover:shadow-[inset_0_0_24px_rgba(200,90,50,0.08)]"
                        }`}
                        onClick={() => {
                          setSelectedTier(offer.id);
                          setSubmitted(false);
                        }}
                      >
                        <td
                          className={`py-5 pl-4 pr-4 font-display text-2xl tracking-[0.02em] transition-colors ${
                            isSelected
                              ? "text-[#F2EFE9]"
                              : "text-[#0B0B0A] group-hover:text-[#C85A32]"
                          }`}
                        >
                          {offer.duration}
                        </td>
                        <td
                          className={`py-5 pr-4 text-sm line-through tabular-nums ${
                            isSelected ? "text-[#8C877E]" : "text-[#5A564F]"
                          }`}
                        >
                          {offer.regularPrice}
                        </td>
                        <td
                          className={`py-5 pr-4 font-display text-3xl tabular-nums transition-colors ${
                            isSelected
                              ? "text-[#C85A32]"
                              : "text-[#0B0B0A] group-hover:text-[#C85A32]"
                          }`}
                        >
                          {offer.offerPrice}
                        </td>
                        <td
                          className={`py-5 pr-4 text-xs font-medium tabular-nums ${
                            isSelected ? "text-[#CFCAC0]" : "text-[#3A3833]"
                          }`}
                        >
                          {offer.perMonth}
                        </td>
                        <td className="py-5 pr-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#C85A32] tabular-nums">
                          {offer.savings}
                        </td>
                        <td className="py-5 pr-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTier(offer.id);
                              setSubmitted(false);
                              document
                                .getElementById("apply")
                                ?.scrollIntoView({ behavior: "smooth" });
                            }}
                            className={`border px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                              isSelected
                                ? "border-[#C85A32] bg-[#C85A32] text-[#0B0B0A] hover:bg-[#F2EFE9]"
                                : "border-[#0B0B0A]/30 text-[#0B0B0A] group-hover:border-[#0B0B0A] group-hover:bg-[#0B0B0A] group-hover:text-[#F2EFE9]"
                            }`}
                          >
                            {isSelected ? "Selected" : "Choose Plan"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Included Club Facilities */}
          <div className="mt-20 border-t border-[#0B0B0A]/15 pt-16">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#5A564F]">
                  Included Across The Club
                </div>
                <h2 className="mt-2 font-display text-4xl leading-none tracking-[0.02em] md:text-5xl">
                  SEVEN CORE FACILITIES
                </h2>
              </div>
              <div className="grid grid-cols-1 border-t border-[#0B0B0A]/15 sm:grid-cols-2 lg:col-span-8">
                {FACILITIES.map((facility, idx) => (
                  <div
                    key={facility.code}
                    className={`group facility-item border-b border-[#0B0B0A]/15 py-5 pl-3 hover:pl-4 ${
                      idx % 2 === 1 ? "sm:border-l sm:pl-6 sm:hover:pl-7" : "sm:pr-6"
                    }`}
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-semibold uppercase tracking-[0.12em] text-[#0B0B0A] transition-colors group-hover:text-[#C85A32]">
                        {facility.name}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C85A32]">
                        {facility.code}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5A564F]">
                      {facility.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Application Form + Club Standards FAQ */}
      <section id="apply" className="bg-[#0B0B0A] text-[#F2EFE9]">
        <div className="mx-auto max-w-[1440px] px-6 py-24 md:px-12 md:py-32">
          <div className="grid grid-cols-1 gap-16 lg:grid-cols-12">
            {/* Application */}
            <div className="lg:col-span-6">
              <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#C85A32]">
                Admissions Application
              </div>
              <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[0.02em]">
                CLAIM YOUR OFFER
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[#8C877E]">
                Lock in your selected seasonal rate and preferred floor timing
                window. Our desk confirms onboarding within 24 hours.
              </p>

              {submitted ? (
                <div className="mt-10 border border-[#C85A32] bg-[#131311] p-8">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#C85A32]">
                    <Check className="h-4 w-4" />
                    Offer Reserved
                  </div>
                  <h3 className="mt-4 font-display text-4xl text-[#F2EFE9]">
                    WALKTHROUGH SCHEDULED
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#CFCAC0]">
                    Thank you, {applicant.name}. We have locked the{" "}
                    <span className="text-[#F2EFE9]">
                      {selectedPlanObj.duration} ({selectedPlanObj.offerPrice})
                    </span>{" "}
                    offer for the{" "}
                    <span className="text-[#F2EFE9]">{applicant.schedule}</span>{" "}
                    window and sent details to {applicant.email}.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-10 space-y-6">
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                      Select Duration Offer
                    </label>
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {MEMBERSHIP_OFFERS.map((tier) => {
                        const active = selectedTier === tier.id;
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() => setSelectedTier(tier.id)}
                            className={`border px-3 py-3 text-left transition-colors ${
                              active
                                ? "border-[#C85A32] bg-[#C85A32] text-[#0B0B0A]"
                                : "border-[#F2EFE9]/20 text-[#F2EFE9] hover:border-[#F2EFE9]/50"
                            }`}
                          >
                            <div className="text-xs font-semibold uppercase tracking-[0.12em]">
                              {tier.duration}
                            </div>
                            <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                              <span className="text-sm font-bold">
                                {tier.offerPrice}
                              </span>
                              <span
                                className={`text-[11px] line-through ${
                                  active ? "text-[#0B0B0A]/65" : "text-[#8C877E]"
                                }`}
                              >
                                {tier.regularPrice}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={applicant.name}
                        onChange={(e) =>
                          setApplicant((p) => ({ ...p, name: e.target.value }))
                        }
                        placeholder="Julian Mercer"
                        className="mt-2 w-full border-b border-[#F2EFE9]/25 bg-transparent py-2.5 text-sm text-[#F2EFE9] placeholder-[#5A564F] focus:border-[#C85A32] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={applicant.email}
                        onChange={(e) =>
                          setApplicant((p) => ({ ...p, email: e.target.value }))
                        }
                        placeholder="julian@domain.com"
                        className="mt-2 w-full border-b border-[#F2EFE9]/25 bg-transparent py-2.5 text-sm text-[#F2EFE9] placeholder-[#5A564F] focus:border-[#C85A32] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                        Phone
                      </label>
                      <input
                        type="tel"
                        value={applicant.phone}
                        onChange={(e) =>
                          setApplicant((p) => ({ ...p, phone: e.target.value }))
                        }
                        placeholder="+91 98200 41800"
                        className="mt-2 w-full border-b border-[#F2EFE9]/25 bg-transparent py-2.5 text-sm text-[#F2EFE9] placeholder-[#5A564F] focus:border-[#C85A32] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                        Preferred Gym Timing
                      </label>
                      <select
                        value={applicant.schedule}
                        onChange={(e) =>
                          setApplicant((p) => ({
                            ...p,
                            schedule: e.target.value,
                          }))
                        }
                        className="mt-2 w-full border-b border-[#F2EFE9]/25 bg-[#0B0B0A] py-2.5 text-sm text-[#F2EFE9] focus:border-[#C85A32] focus:outline-none"
                      >
                        <option>5:00 AM – 11:00 AM (Mixed)</option>
                        <option>11:00 AM – 2:00 PM (Ladies Only)</option>
                        <option>4:00 PM – 11:00 PM (Mixed)</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#F2EFE9] py-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#0B0B0A] transition-colors hover:bg-[#C85A32] sm:w-auto sm:px-10"
                  >
                    Lock In {selectedPlanObj.duration} Offer ({selectedPlanObj.offerPrice})
                  </button>
                </form>
              )}
            </div>

            {/* Standards FAQ */}
            <div className="lg:col-span-6 lg:pl-8">
              <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#8C877E]">
                Club Standards
              </div>
              <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[0.02em]">
                FREQUENT QUESTIONS
              </h2>

              <div className="mt-10 divide-y divide-[#F2EFE9]/14 border-y border-[#F2EFE9]/14">
                {STANDARDS_FAQ.map((item, idx) => {
                  const open = openFaq === idx;
                  return (
                    <div key={item.q} className="py-5">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(open ? null : idx)}
                        className="flex w-full items-center justify-between gap-4 text-left"
                      >
                        <span className="text-sm font-medium text-[#F2EFE9]">
                          {item.q}
                        </span>
                        {open ? (
                          <Minus className="h-4 w-4 shrink-0 text-[#C85A32]" />
                        ) : (
                          <Plus className="h-4 w-4 shrink-0 text-[#8C877E]" />
                        )}
                      </button>
                      {open && (
                        <p className="mt-3 pr-8 text-sm leading-relaxed text-[#8C877E]">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
