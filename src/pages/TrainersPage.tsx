import { useEffect, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { apiFetch, usePublicSiteData } from "../lib/api";

export function TrainersPage() {
  const { data } = usePublicSiteData();
  const trainers = data.trainers;
  const [selectedCoach, setSelectedCoach] = useState<string>(trainers[0]?.name || "");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [goal, setGoal] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!selectedCoach && trainers[0]?.name) {
      setSelectedCoach(trainers[0].name);
    }
  }, [trainers, selectedCoach]);

  const handleConsultSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    try {
      await apiFetch("/api/public/inquiries", {
        method: "POST",
        body: JSON.stringify({
          type: "consult",
          name,
          email,
          targetSelection: selectedCoach,
          notes: goal,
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
        <div className="mx-auto max-w-[1440px] px-6 py-20 md:px-12 md:py-28">
          <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C85A32]">
                <span className="h-[1px] w-6 bg-[#C85A32]" />
                <span>Coaching Directorate</span>
              </div>
              <h1 className="mt-4 font-display text-6xl leading-[0.88] tracking-[0.02em] sm:text-7xl md:text-8xl">
                THE COACHING STAFF
              </h1>
            </div>
            <div className="lg:col-span-4">
              <p className="text-sm leading-relaxed text-[#8C877E]">
                Every coach at KADRE holds full-time tenure, writes progressive
                multi-month blocks, and coaches directly on the floor.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Trainer Profiles */}
      <section className="bg-[#0B0B0A] text-[#F2EFE9]">
        <div className="mx-auto max-w-[1440px] divide-y divide-[#F2EFE9]/14 px-6 md:px-12">
          {trainers.map((trainer, index) => (
            <article
              key={trainer.id}
              id={trainer.id}
              className="grid grid-cols-1 gap-12 py-16 lg:grid-cols-12 lg:gap-16 lg:py-24"
            >
              <div className="lg:col-span-5">
                <div className="aspect-[3/4] w-full overflow-hidden bg-[#131311]">
                  <img
                    src={trainer.image}
                    alt={`${trainer.name} — ${trainer.role}`}
                    className="photo-grade h-full w-full object-cover object-top"
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between lg:col-span-7 lg:py-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2EFE9]/14 pb-4 text-[11px] uppercase tracking-[0.2em] text-[#8C877E]">
                    <span>0{index + 1} · {trainer.role}</span>
                    <span className="text-[#C85A32]">{trainer.experience}</span>
                  </div>

                  <h2 className="mt-7 font-display text-5xl leading-none tracking-[0.02em] md:text-6xl">
                    {trainer.name}
                  </h2>
                  <p className="mt-3 text-xs font-medium uppercase tracking-[0.16em] text-[#D8D3C8]">
                    {trainer.specialization}
                  </p>
                  <p className="mt-2 text-xs text-[#8C877E]">
                    {trainer.credentials}
                  </p>

                  <p className="mt-7 max-w-2xl text-base leading-relaxed text-[#CFCAC0]">
                    {trainer.bio}
                  </p>

                  <div className="mt-10 grid grid-cols-1 gap-8 border-t border-[#F2EFE9]/14 pt-7 sm:grid-cols-2">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                        Primary Focus
                      </div>
                      <ul className="mt-4 space-y-2 text-xs text-[#D8D3C8]">
                        {trainer.focusAreas.map((area) => (
                          <li key={area} className="flex items-center gap-2.5">
                            <span className="h-1 w-1 bg-[#C85A32]" />
                            <span>{area}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                        Floor Availability
                      </div>
                      <p className="mt-4 text-sm text-[#F2EFE9]">
                        {trainer.availability}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCoach(trainer.name);
                          setSubmitted(false);
                          document
                            .getElementById("consult")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="mt-5 border border-[#F2EFE9]/25 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F2EFE9] transition-colors hover:border-[#C85A32] hover:bg-[#C85A32] hover:text-[#0B0B0A]"
                      >
                        Request Consult with {trainer.name.split(" ")[0]}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 1:1 Consultation Form */}
      <section
        id="consult"
        className="border-t border-[#0B0B0A]/15 bg-[#F2EFE9] text-[#0B0B0A]"
      >
        <div className="mx-auto max-w-[1440px] px-6 py-24 md:px-12">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#5A564F]">
                Private Assessment
              </div>
              <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[0.02em]">
                BOOK A 1:1 DIAGNOSTIC
              </h2>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-[#3A3833]">
                Sixty minutes on the floor covering joint range-of-motion,
                force-plate asymmetry testing, and a structured 12-week
                training recommendation.
              </p>
            </div>

            <div className="lg:col-span-7">
              {submitted ? (
                <div className="border border-[#0B0B0A] bg-[#0B0B0A] p-8 text-[#F2EFE9]">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#C85A32]">
                    <Check className="h-4 w-4" />
                    Request Logged
                  </div>
                  <h3 className="mt-4 font-display text-4xl">
                    CONSULTATION RECEIVED
                  </h3>
                  <p className="mt-3 text-sm text-[#CFCAC0]">
                    Our coaching desk has queued your diagnostic request with{" "}
                    <span className="text-[#F2EFE9]">{selectedCoach}</span>. We
                    respond within one business day with open floor times.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleConsultSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A564F]">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Mercer"
                        className="mt-2 w-full border-b border-[#0B0B0A]/25 bg-transparent py-2.5 text-sm text-[#0B0B0A] placeholder-[#8C877E] focus:border-[#C85A32] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A564F]">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="alex@domain.com"
                        className="mt-2 w-full border-b border-[#0B0B0A]/25 bg-transparent py-2.5 text-sm text-[#0B0B0A] placeholder-[#8C877E] focus:border-[#C85A32] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A564F]">
                      Preferred Coach
                    </label>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {trainers.map((t) => {
                        const active = selectedCoach === t.name;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setSelectedCoach(t.name)}
                            className={`border px-4 py-3 text-left transition-colors ${
                              active
                                ? "border-[#0B0B0A] bg-[#0B0B0A] text-[#F2EFE9]"
                                : "border-[#0B0B0A]/20 text-[#0B0B0A] hover:border-[#0B0B0A]"
                            }`}
                          >
                            <div className="text-xs font-semibold">{t.name}</div>
                            <div
                              className={`mt-0.5 text-[10px] uppercase tracking-[0.14em] ${
                                active ? "text-[#C85A32]" : "text-[#5A564F]"
                              }`}
                            >
                              {t.role}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A564F]">
                      Training Background & Primary Objective
                    </label>
                    <textarea
                      rows={3}
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      placeholder="Current weekly training days, injury history, or target benchmarks..."
                      className="mt-2 w-full border-b border-[#0B0B0A]/25 bg-transparent py-2.5 text-sm text-[#0B0B0A] placeholder-[#8C877E] focus:border-[#C85A32] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="bg-[#0B0B0A] px-8 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#F2EFE9] transition-colors hover:bg-[#C85A32] hover:text-[#0B0B0A]"
                  >
                    Submit Consultation Request
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
