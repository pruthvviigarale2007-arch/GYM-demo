import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  CreditCard,
  Dumbbell,
  LayoutGrid,
} from "lucide-react";
import { DASHBOARD_DATA } from "../data/clubData";
import { apiFetch } from "../lib/api";

type TabId = "overview" | "attendance" | "program" | "membership";

const SIDEBAR_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "program", label: "Program", icon: Dumbbell },
  { id: "membership", label: "Membership Availed", icon: CreditCard },
];

export function DashboardPage() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [hoveredWeek, setHoveredWeek] = useState<number | null>(3);
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [portalData, setPortalData] = useState(DASHBOARD_DATA);
  const [records, setRecords] = useState(DASHBOARD_DATA.attendance.records);
  const [checkInError, setCheckInError] = useState("");

  useEffect(() => {
    apiFetch<typeof DASHBOARD_DATA>("/api/public/member-portal/KDR-0184")
      .then((res) => {
        setPortalData(res);
        setRecords(res.attendance.records);
        const hasTodayActive = res.attendance.records.some(
          (r) => r.date === new Date().toISOString().slice(0, 10)
        );
        if (hasTodayActive) setCheckedInToday(false);
      })
      .catch(() => {});
  }, []);

  const { member, attendance, enrolledProgram, membershipAvailed } = portalData;

  const handleMarkCheckIn = async () => {
    if (checkedInToday) return;
    setCheckInError("");
    try {
      const res = await apiFetch<{ checkInTime: string; date: string }>(
        `/api/public/member-portal/${member.id}/checkin`,
        { method: "POST" }
      );
      setCheckedInToday(true);
      setRecords((prev) => [
        {
          date: res.date,
          checkIn: res.checkInTime,
          window: attendance.preferredWindow,
          program: enrolledProgram.name,
          status: "Present",
        },
        ...prev,
      ]);
    } catch (err) {
      setCheckInError(err instanceof Error ? err.message : "Unable to check in");
    }
  };

  const totalAttended =
    attendance.sessionsThisMonth + (checkedInToday ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#0B0B0A] text-[#F2EFE9]">
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Compact Sidebar */}
        <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#F2EFE9]/12 bg-[#111110] lg:w-[232px] lg:border-b-0 lg:border-r">
          <div>
            <div className="flex h-16 items-center justify-between border-b border-[#F2EFE9]/12 px-5">
              <Link to="/" className="flex items-baseline gap-2.5">
                <span className="font-display text-2xl tracking-[0.14em] text-[#F2EFE9]">
                  KADRE
                </span>
                <span className="text-[9px] font-medium uppercase tracking-[0.2em] text-[#C85A32]">
                  User Panel
                </span>
              </Link>
              <Link
                to="/"
                className="text-[10px] uppercase tracking-[0.16em] text-[#8C877E] hover:text-[#F2EFE9] lg:hidden"
              >
                Exit
              </Link>
            </div>

            <div className="border-b border-[#F2EFE9]/10 px-5 py-4">
              <div className="text-xs font-medium text-[#F2EFE9]">
                {member.name}
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                <span>{member.id}</span>
                <span className="text-[#C85A32]">{membershipAvailed.status}</span>
              </div>
            </div>

            <nav
              className="grid grid-cols-2 gap-1.5 px-3 py-3 lg:flex lg:flex-col lg:gap-0 lg:space-y-1"
              aria-label="Dashboard sections"
            >
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 text-left text-xs font-medium tracking-[0.03em] transition-colors ${
                      active
                        ? "border-l-2 border-[#C85A32] bg-[#1C1B19] text-[#F2EFE9]"
                        : "text-[#8C877E] hover:text-[#F2EFE9]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-[#C85A32]" : "text-[#5A564F]"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="hidden border-t border-[#F2EFE9]/12 p-5 lg:block">
            <div className="text-[10px] uppercase tracking-[0.18em] text-[#5A564F]">
              Assigned Coach
            </div>
            <div className="mt-1 text-xs font-medium text-[#D8D3C8]">
              {member.coach}
            </div>
            <Link
              to="/"
              className="mt-5 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#8C877E] transition-colors hover:text-[#F2EFE9]"
            >
              <ArrowLeft className="h-3 w-3" />
              Return to Club Site
            </Link>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 bg-[#0B0B0A]">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2EFE9]/12 px-6 py-4 md:px-10">
            <div>
              <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#8C877E]">
                Attendance · Program · Membership Availed
              </div>
              <h1 className="mt-1 font-display text-3xl leading-none tracking-[0.03em] text-[#F2EFE9]">
                {activeTab === "overview" && "USER PANEL"}
                {activeTab === "attendance" && "ATTENDANCE"}
                {activeTab === "program" && "ENROLLED PROGRAM"}
                {activeTab === "membership" && "MEMBERSHIP AVAILED"}
              </h1>
            </div>

            <button
              type="button"
              onClick={handleMarkCheckIn}
              disabled={checkedInToday}
              className={`inline-flex items-center gap-2 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                checkedInToday
                  ? "border border-[#F2EFE9]/20 bg-[#131311] text-[#8C877E]"
                  : "bg-[#C85A32] text-[#0B0B0A] hover:bg-[#F2EFE9]"
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {checkedInToday ? "Checked In Today" : "Mark Check-In"}
            </button>
          </div>

          <div className="p-6 md:p-10">
            {checkInError && (
              <div className="mb-5 border border-[#C85A32] bg-[#131311] px-4 py-3 text-xs text-[#F2EFE9]">
                {checkInError}
              </div>
            )}
            {/* 3-Card Summary Strip: Attendance, Program, Membership Availed */}
            <div className="grid grid-cols-1 border border-[#F2EFE9]/12 bg-[#131311] md:grid-cols-3">
              <div className="p-5 md:p-6">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#8C877E]">
                  <span>Attendance</span>
                  <span className="text-[#C85A32] tabular-nums">
                    {attendance.currentStreak} Streak
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-display text-4xl leading-none tabular-nums text-[#F2EFE9]">
                    {attendance.rate}
                  </span>
                  <span className="text-xs uppercase tracking-[0.14em] text-[#8C877E] tabular-nums">
                    {totalAttended} / {attendance.scheduledThisMonth} Days
                  </span>
                </div>
              </div>

              <div className="border-t border-[#F2EFE9]/12 p-5 md:border-l md:border-t-0 md:p-6">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#8C877E]">
                  <span>Active Program</span>
                  <span className="text-[#C85A32]">{enrolledProgram.cadence}</span>
                </div>
                <div className="mt-3 font-display text-2xl leading-tight tracking-[0.02em] text-[#F2EFE9]">
                  {enrolledProgram.name}
                </div>
                <div className="mt-1 text-xs text-[#8C877E]">
                  Coach: {enrolledProgram.coach}
                </div>
              </div>

              <div className="border-t border-[#F2EFE9]/12 p-5 md:border-l md:border-t-0 md:p-6">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#8C877E]">
                  <span>Membership Availed</span>
                  <span className="text-[#C85A32]">
                    {membershipAvailed.status}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="font-display text-4xl leading-none tabular-nums text-[#F2EFE9]">
                    {membershipAvailed.offerPaid}
                  </span>
                  <span className="text-xs uppercase tracking-[0.14em] text-[#8C877E]">
                    {membershipAvailed.planName}
                  </span>
                </div>
                <div className="mt-1 text-xs text-[#8C877E] tabular-nums">
                  Valid until {membershipAvailed.validUntil}
                </div>
              </div>
            </div>

            {/* OVERVIEW OR ATTENDANCE */}
            {(activeTab === "overview" || activeTab === "attendance") && (
              <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
                {/* Weekly Attendance Chart */}
                <div
                  className={`border border-[#F2EFE9]/12 bg-[#131311] p-6 ${
                    activeTab === "attendance" ? "xl:col-span-5" : "xl:col-span-6"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2EFE9]/10 pb-4">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                        Attendance Consistency
                      </div>
                      <div className="mt-1 text-sm font-medium text-[#F2EFE9]">
                        Weekly Check-Ins vs Target (6 Days)
                      </div>
                    </div>
                    <span className="text-[10px] uppercase tracking-[0.16em] text-[#C85A32]">
                      {attendance.preferredWindow}
                    </span>
                  </div>

                  <div className="mt-8 grid h-48 grid-cols-4 items-end gap-6 border-b border-[#F2EFE9]/12 pb-3">
                    {attendance.weeklyBars.map((bar, idx) => {
                      const pct = Math.round((bar.attended / bar.target) * 100);
                      const active = hoveredWeek === idx;
                      return (
                        <div
                          key={bar.week}
                          onMouseEnter={() => setHoveredWeek(idx)}
                          className="flex h-full cursor-pointer flex-col justify-end"
                        >
                          <div className="mb-2 text-center text-[11px] tabular-nums text-[#8C877E]">
                            {bar.attended}/{bar.target}
                          </div>
                          <div className="flex h-full items-end justify-center">
                            <div
                              style={{ height: `${pct}%` }}
                              className={`w-10 transition-colors sm:w-12 ${
                                active ? "bg-[#C85A32]" : "bg-[#F2EFE9]/80"
                              }`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-3 grid grid-cols-4 text-center text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C877E]">
                    {attendance.weeklyBars.map((bar, idx) => (
                      <span
                        key={bar.week}
                        className={hoveredWeek === idx ? "text-[#F2EFE9]" : ""}
                      >
                        {bar.week}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Attendance Log */}
                <div
                  className={`border border-[#F2EFE9]/12 bg-[#131311] p-6 ${
                    activeTab === "attendance" ? "xl:col-span-7" : "xl:col-span-6"
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[#F2EFE9]/10 pb-4">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                        Check-In History
                      </div>
                      <div className="mt-1 text-sm font-medium text-[#F2EFE9]">
                        Recent Floor Attendance
                      </div>
                    </div>
                    <span className="text-xs tabular-nums text-[#8C877E]">
                      {records.length} Entries
                    </span>
                  </div>

                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#F2EFE9]/10 text-[10px] uppercase tracking-[0.18em] text-[#5A564F]">
                          <th className="py-3 pr-4">Date</th>
                          <th className="py-3 pr-4">Check-In</th>
                          <th className="py-3 pr-4">Timing Window</th>
                          <th className="py-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2EFE9]/8">
                        {records.map((row, idx) => (
                          <tr key={`${row.date}-${idx}`}>
                            <td className="py-3.5 pr-4 tabular-nums text-[#8C877E]">
                              {row.date}
                            </td>
                            <td className="py-3.5 pr-4 tabular-nums font-medium text-[#F2EFE9]">
                              {row.checkIn}
                            </td>
                            <td className="py-3.5 pr-4 text-[#CFCAC0]">
                              {row.window}
                            </td>
                            <td className="py-3.5 text-right text-[10px] font-semibold uppercase tracking-[0.16em]">
                              <span
                                className={
                                  row.status === "Present"
                                    ? "text-[#C85A32]"
                                    : "text-[#5A564F]"
                                }
                              >
                                {row.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* OVERVIEW OR PROGRAM + MEMBERSHIP AVAILED */}
            {(activeTab === "overview" ||
              activeTab === "program" ||
              activeTab === "membership") && (
              <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
                {/* Enrolled Program */}
                {(activeTab === "overview" || activeTab === "program") && (
                  <div
                    className={`border border-[#F2EFE9]/12 bg-[#131311] p-6 ${
                      activeTab === "program" ? "xl:col-span-12" : "xl:col-span-7"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2EFE9]/10 pb-4">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C85A32]">
                          {enrolledProgram.trackCode} · Active Program
                        </div>
                        <div className="mt-1 font-display text-3xl tracking-[0.02em] text-[#F2EFE9]">
                          {enrolledProgram.name}
                        </div>
                      </div>
                      <div className="text-right text-xs text-[#8C877E]">
                        <div>Coach: {enrolledProgram.coach}</div>
                        <div className="mt-0.5 text-[#D8D3C8]">
                          {enrolledProgram.goal}
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2">
                      {enrolledProgram.supportIncluded.map((item) => (
                        <span
                          key={item}
                          className="border border-[#F2EFE9]/16 bg-[#0B0B0A] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#D8D3C8]"
                        >
                          {item}
                        </span>
                      ))}
                    </div>

                    <div className="mt-6 divide-y divide-[#F2EFE9]/8 border-t border-[#F2EFE9]/10">
                      {enrolledProgram.weeklySplit.map((day) => (
                        <div
                          key={day.day}
                          className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
                        >
                          <div className="flex items-center gap-4">
                            <span className="w-10 font-semibold uppercase tracking-[0.16em] text-[#C85A32]">
                              {day.day}
                            </span>
                            <span className="font-medium text-[#F2EFE9]">
                              {day.focus}
                            </span>
                          </div>
                          <div className="flex items-center gap-5 tabular-nums text-[#8C877E]">
                            <span>{day.coach}</span>
                            <span className="text-[#F2EFE9]">{day.time}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Membership Availed */}
                {(activeTab === "overview" || activeTab === "membership") && (
                  <div
                    className={`border border-[#F2EFE9]/12 bg-[#131311] p-6 ${
                      activeTab === "membership"
                        ? "xl:col-span-12"
                        : "xl:col-span-5"
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-[#F2EFE9]/10 pb-4">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C85A32]">
                          {membershipAvailed.planCode} · Membership Availed
                        </div>
                        <div className="mt-1 font-display text-3xl tracking-[0.02em] text-[#F2EFE9]">
                          {membershipAvailed.planName}
                        </div>
                      </div>
                      <span className="border border-[#C85A32]/50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C85A32]">
                        {membershipAvailed.status}
                      </span>
                    </div>

                    <div className="mt-5 flex items-baseline justify-between border-b border-[#F2EFE9]/10 pb-5 tabular-nums">
                      <div>
                        <div className="text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                          Special Offer Paid
                        </div>
                        <div className="mt-1 flex items-baseline gap-2.5">
                          <span className="font-display text-4xl text-[#F2EFE9]">
                            {membershipAvailed.offerPaid}
                          </span>
                          <span className="text-xs text-[#5A564F] line-through">
                            {membershipAvailed.regularPrice}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                          Savings
                        </div>
                        <div className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#C85A32]">
                          {membershipAvailed.savings}
                        </div>
                      </div>
                    </div>

                    <dl className="mt-5 space-y-3 text-xs">
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#8C877E]">Validity</dt>
                        <dd className="tabular-nums text-[#F2EFE9]">
                          {membershipAvailed.startDate} –{" "}
                          {membershipAvailed.validUntil}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#8C877E]">Remaining</dt>
                        <dd className="tabular-nums text-[#C85A32]">
                          {membershipAvailed.daysRemaining} Days
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#8C877E]">Timing Access</dt>
                        <dd className="text-right text-[#F2EFE9]">
                          {membershipAvailed.timingAccess}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-[#8C877E]">Receipt Ref</dt>
                        <dd className="tabular-nums text-[#8C877E]">
                          {membershipAvailed.receiptId}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-6 border-t border-[#F2EFE9]/10 pt-4">
                      <div className="text-[10px] uppercase tracking-[0.18em] text-[#8C877E]">
                        Facilities Included
                      </div>
                      <ul className="mt-3 grid grid-cols-1 gap-2 text-xs text-[#D8D3C8] sm:grid-cols-2">
                        {membershipAvailed.facilitiesAvailed.map((facility) => (
                          <li key={facility} className="flex items-center gap-2">
                            <span className="h-1 w-1 bg-[#C85A32]" />
                            <span>{facility}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
