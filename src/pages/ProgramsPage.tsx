import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { type ScheduleSession } from "../data/clubData";
import { apiFetch, usePublicSiteData } from "../lib/api";

const FILTERS: Array<"All" | ScheduleSession["discipline"]> = [
  "All",
  "Strength",
  "Conditioning",
  "Olympic",
  "Mobility",
];

export function ProgramsPage() {
  const { data } = usePublicSiteData();
  const [sessions, setSessions] = useState<ScheduleSession[]>(data.weeklySessions);
  const [activeFilter, setActiveFilter] = useState<(typeof FILTERS)[number]>("All");
  const [reservedIds, setReservedIds] = useState<string[]>(["s1"]);

  useEffect(() => {
    setSessions(data.weeklySessions);
  }, [data.weeklySessions]);

  const filteredSessions =
    activeFilter === "All"
      ? sessions
      : sessions.filter((s) => s.discipline === activeFilter);

  const toggleReserve = async (id: string) => {
    const isReserved = reservedIds.includes(id);
    const action = isReserved ? "release" : "reserve";
    setReservedIds((prev) =>
      isReserved ? prev.filter((item) => item !== id) : [...prev, id]
    );
    try {
      const updated = await apiFetch<{ id: string; spotsRemaining: number }>(
        `/api/public/sessions/${id}/reserve`,
        {
          method: "POST",
          body: JSON.stringify({ action }),
        }
      );
      setSessions((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, spotsRemaining: updated.spotsRemaining } : s
        )
      );
    } catch {
      // revert on failure
      setReservedIds((prev) =>
        isReserved ? [...prev, id] : prev.filter((item) => item !== id)
      );
    }
  };

  return (
    <div className="page-enter pt-[72px]">
      {/* Page Header */}
      <section className="border-b border-[#F2EFE9]/14 bg-[#0B0B0A] text-[#F2EFE9]">
        <div className="mx-auto max-w-[1440px] px-6 py-20 md:px-12 md:py-28">
          <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C85A32]">
                <span className="h-[1px] w-6 bg-[#C85A32]" />
                <span>Curriculum & Weekly Timetable</span>
              </div>
              <h1 className="mt-4 font-display text-6xl leading-[0.88] tracking-[0.02em] sm:text-7xl md:text-8xl">
                TRAINING PROGRAMS
              </h1>
            </div>
            <div className="lg:col-span-4">
              <p className="text-sm leading-relaxed text-[#8C877E]">
                Live club programs published by our coaching directorate. Floor
                slots run across Morning Mixed, Midday Ladies Only, and Evening
                Mixed hours.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Program Index */}
      <section className="bg-[#0B0B0A] text-[#F2EFE9]">
        <div className="mx-auto max-w-[1440px] divide-y divide-[#F2EFE9]/14 px-6 md:px-12">
          {data.programs.map((program, idx) => {
            const isEven = idx % 2 === 1;
            return (
              <article
                key={program.id}
                className="grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-12 lg:gap-14 lg:py-24"
              >
                <div
                  className={`group overflow-hidden lg:col-span-7 ${
                    isEven ? "lg:order-2" : "lg:order-1"
                  }`}
                >
                  <div
                    className={`${program.aspectClass || "aspect-[16/9]"} max-h-[540px] w-full overflow-hidden bg-[#131311]`}
                  >
                    <img
                      src={program.image}
                      alt={program.title}
                      className="photo-grade photo-grade-zoom h-full w-full object-cover"
                    />
                  </div>
                </div>

                <div
                  className={`lg:col-span-5 ${
                    isEven ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[#F2EFE9]/14 pb-3 text-[11px] uppercase tracking-[0.2em] text-[#8C877E]">
                    <span className="text-[#C85A32]">{program.index}</span>
                    <span>
                      {program.cadence} · {program.duration}
                      {program.difficulty ? ` · ${program.difficulty}` : ""}
                    </span>
                  </div>

                  <h2 className="mt-6 font-display text-4xl leading-none tracking-[0.02em] md:text-5xl">
                    {program.title}
                  </h2>
                  <p className="mt-2 text-xs font-medium uppercase tracking-[0.16em] text-[#A7A196]">
                    {program.subtitle} — {program.ratio}
                  </p>
                  {program.trainerName && (
                    <p className="mt-2 text-xs text-[#C85A32]">
                      Lead Coach: {program.trainerName}
                      {program.schedule ? ` · ${program.schedule}` : ""}
                    </p>
                  )}
                  <p className="mt-5 text-sm leading-relaxed text-[#8C877E]">
                    {program.summary}
                  </p>

                  {program.protocol && program.protocol.length > 0 && (
                    <ul className="mt-6 space-y-2.5 border-t border-[#F2EFE9]/12 pt-5 text-xs text-[#D8D3C8]">
                      {program.protocol.map((step) => (
                        <li key={step} className="flex items-start gap-3">
                          <span className="mt-1.5 h-1 w-1 shrink-0 bg-[#C85A32]" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Weekly Timetable — Bone (#F2EFE9) light editorial table */}
      <section className="bg-[#F2EFE9] text-[#0B0B0A]">
        <div className="mx-auto max-w-[1440px] px-6 py-24 md:px-12 md:py-28">
          <div className="flex flex-col justify-between gap-8 border-b border-[#0B0B0A]/15 pb-8 lg:flex-row lg:items-end">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#5A564F]">
                Block 04 · Live Club Floor Schedule
              </div>
              <h2 className="mt-3 font-display text-5xl leading-[0.9] tracking-[0.02em] md:text-6xl">
                WEEKLY SESSIONS
              </h2>
            </div>

            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter sessions by discipline">
              {FILTERS.map((filter) => {
                const active = activeFilter === filter;
                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setActiveFilter(filter)}
                    className={`border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                      active
                        ? "border-[#0B0B0A] bg-[#0B0B0A] text-[#F2EFE9]"
                        : "border-[#0B0B0A]/20 bg-transparent text-[#3A3833] hover:border-[#0B0B0A]"
                    }`}
                  >
                    {filter}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile Stacked Editorial Schedule */}
          <div className="mt-4 divide-y divide-[#0B0B0A]/14 md:hidden">
            {filteredSessions.map((session) => {
              const isReserved = reservedIds.includes(session.id);
              return (
                <div key={`mob-${session.id}`} className="py-5">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em]">
                    <span className="font-semibold text-[#C85A32]">
                      {session.discipline}
                    </span>
                    <span className="tabular-nums text-[#5A564F]">
                      {session.day} · {session.time} ·{" "}
                      <span
                        className={
                          session.access === "Ladies Only"
                            ? "font-semibold text-[#C85A32]"
                            : ""
                        }
                      >
                        {session.access}
                      </span>
                    </span>
                  </div>
                  <div className="mt-2 font-medium text-[#0B0B0A]">
                    {session.title}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-[#5A564F]">
                    <span>
                      {session.coach} · {session.bay}
                    </span>
                    <span className="tabular-nums">
                      {session.spotsRemaining}/{session.capacity} open
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleReserve(session.id)}
                    className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 border px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                      isReserved
                        ? "border-[#0B0B0A] bg-[#0B0B0A] text-[#F2EFE9]"
                        : "border-[#0B0B0A]/30 text-[#0B0B0A]"
                    }`}
                  >
                    {isReserved ? (
                      <>
                        <Check className="h-3 w-3 text-[#C85A32]" />
                        Reserved
                      </>
                    ) : (
                      "Hold Spot"
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#0B0B0A]/15 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A564F]">
                  <th className="py-4 pr-4">Day / Time</th>
                  <th className="py-4 pr-4">Discipline</th>
                  <th className="py-4 pr-4">Session Focus</th>
                  <th className="py-4 pr-4">Coach</th>
                  <th className="py-4 pr-4">Space</th>
                  <th className="py-4 pr-4">Availability</th>
                  <th className="py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0B0B0A]/12 text-sm">
                {filteredSessions.map((session) => {
                  const isReserved = reservedIds.includes(session.id);
                  return (
                    <tr
                      key={session.id}
                      className="group border-l-2 border-l-transparent transition-all duration-200 hover:border-l-[#C85A32] hover:bg-[#0B0B0A]/[0.045]"
                    >
                      <td className="py-5 pr-4 tabular-nums">
                        <span className="font-semibold text-[#0B0B0A]">
                          {session.day}
                        </span>
                        <span className="ml-2.5 text-xs text-[#5A564F]">
                          {session.time}
                        </span>
                        <span
                          className={`ml-2 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                            session.access === "Ladies Only"
                              ? "text-[#C85A32]"
                              : "text-[#8C877E]"
                          }`}
                        >
                          {session.access}
                        </span>
                      </td>
                      <td className="py-5 pr-4">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C85A32]">
                          {session.discipline}
                        </span>
                      </td>
                      <td className="py-5 pr-4 font-medium text-[#0B0B0A]">
                        {session.title}
                      </td>
                      <td className="py-5 pr-4 text-[#3A3833]">{session.coach}</td>
                      <td className="py-5 pr-4 text-xs text-[#5A564F]">
                        {session.bay}
                      </td>
                      <td className="py-5 pr-4 text-xs tabular-nums text-[#3A3833]">
                        {session.spotsRemaining} / {session.capacity} open
                      </td>
                      <td className="py-5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleReserve(session.id)}
                          className={`inline-flex items-center gap-1.5 border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                            isReserved
                              ? "border-[#0B0B0A] bg-[#0B0B0A] text-[#F2EFE9]"
                              : "border-[#0B0B0A]/30 text-[#0B0B0A] hover:border-[#C85A32] hover:bg-[#C85A32] hover:text-[#0B0B0A]"
                          }`}
                        >
                          {isReserved ? (
                            <>
                              <Check className="h-3 w-3 text-[#C85A32]" />
                              Reserved
                            </>
                          ) : (
                            "Hold Spot"
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-6 border-t border-[#0B0B0A]/15 pt-8 sm:flex-row sm:items-center">
            <p className="text-xs text-[#5A564F]">
              Non-members may attend one diagnostic assessment before selecting a
              program track.
            </p>
            <Link
              to="/membership#apply"
              className="inline-flex items-center gap-2 bg-[#0B0B0A] px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#F2EFE9] transition-colors hover:bg-[#C85A32] hover:text-[#0B0B0A]"
            >
              Book Movement Assessment
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
