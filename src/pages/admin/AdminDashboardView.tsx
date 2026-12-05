import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { apiFetch } from "../../lib/api";

interface DashboardResponse {
  range: string;
  kpis: {
    totalMembers: number;
    activeMembers: number;
    expiredMemberships: number;
    newRegistrations: number;
    todayAttendance: number;
    totalTrainers: number;
    monthlyRevenue: number;
    pendingPayments: number;
    openInquiriesCount: number;
  };
  charts: {
    membershipGrowth: Array<{ month: string; count: number }>;
    monthlyRevenue: Array<{ month: string; revenue: number }>;
    attendanceAnalytics: Array<{ date: string; checkIns: number }>;
  };
  recentRegistrations: Array<{
    id: number;
    member_code: string;
    full_name: string;
    email: string;
    registration_date: string;
    status: string;
    plan_name: string;
  }>;
  upcomingExpirations: Array<{
    id: number;
    member_code: string;
    full_name: string;
    membership_expiry: string;
    status: string;
    plan_name: string;
  }>;
  recentActivities: Array<{
    id: number;
    actor_email: string;
    actor_role: string;
    action: string;
    summary: string;
    created_at: string;
  }>;
}

const DATE_RANGES = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "year", label: "This Year" },
];

export function AdminDashboardView() {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<DashboardResponse>(`/api/admin/dashboard?range=${range}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [range]);

  if (error) {
    return (
      <div className="p-8 text-xs text-[#C85A32]">
        Error loading dashboard: {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-8 text-xs uppercase tracking-[0.2em] text-[#8C877E]">
        Loading live database metrics...
      </div>
    );
  }

  const maxRev = Math.max(1, ...data.charts.monthlyRevenue.map((d) => d.revenue));
  const maxGrowth = Math.max(1, ...data.charts.membershipGrowth.map((d) => d.count));
  const maxAtt = Math.max(1, ...data.charts.attendanceAnalytics.map((d) => d.checkIns));

  const kpiCards = [
    { label: "Total Members", value: String(data.kpis.totalMembers), accent: false },
    { label: "Active Members", value: String(data.kpis.activeMembers), accent: false },
    { label: "Expired Memberships", value: String(data.kpis.expiredMemberships), accent: true },
    { label: "New Registrations", value: String(data.kpis.newRegistrations), accent: false },
    { label: "Today's Attendance", value: String(data.kpis.todayAttendance), accent: true },
    { label: "Total Trainers", value: String(data.kpis.totalTrainers), accent: false },
    {
      label: "Revenue (Filtered)",
      value: `₹${data.kpis.monthlyRevenue.toLocaleString("en-IN")}`,
      accent: false,
    },
    {
      label: "Pending Payments",
      value: `₹${data.kpis.pendingPayments.toLocaleString("en-IN")}`,
      accent: true,
    },
  ];

  return (
    <div>
      {/* Header + Date Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2EFE9]/12 px-6 py-5 md:px-10">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#8C877E]">
            Live SQLite Operations Overview
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold leading-none tracking-tight">
            Admin Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DATE_RANGES.map((item) => {
            const active = range === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRange(item.id)}
                className={`border px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                  active
                    ? "border-[#C85A32] bg-[#C85A32] text-[#0B0B0A]"
                    : "border-[#F2EFE9]/20 text-[#A7A196] hover:border-[#F2EFE9]/50 hover:text-[#F2EFE9]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-6 p-6 md:p-10">
        {/* 8 KPI Cards */}
        <div className="grid grid-cols-2 border border-[#F2EFE9]/12 bg-[#131311] lg:grid-cols-4">
          {kpiCards.map((kpi, idx) => (
            <div
              key={kpi.label}
              className={`p-5 ${
                idx % 2 === 1 ? "border-l border-[#F2EFE9]/12" : ""
              } ${
                idx >= 2 ? "border-t border-[#F2EFE9]/12" : ""
              } ${
                idx >= 4 ? "lg:border-t" : "lg:border-t-0"
              } ${
                idx % 4 !== 0 ? "lg:border-l" : "lg:border-l-0"
              }`}
            >
              <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C877E]">
                {kpi.label}
              </div>
              <div
                className={`mt-2.5 font-display text-4xl leading-none tabular-nums ${
                  kpi.accent ? "text-[#C85A32]" : "text-[#F2EFE9]"
                }`}
              >
                {kpi.value}
              </div>
            </div>
          ))}
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Monthly Revenue Chart */}
          <div className="border border-[#F2EFE9]/12 bg-[#131311] p-6">
            <div className="border-b border-[#F2EFE9]/10 pb-3">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#8C877E]">
                Financials
              </div>
              <div className="mt-1 text-sm font-medium">Monthly Revenue (Paid)</div>
            </div>
            <div className="mt-6 flex h-44 items-end gap-3 border-b border-[#F2EFE9]/12 pb-2">
              {data.charts.monthlyRevenue.map((row) => {
                const h = Math.max(8, Math.round((row.revenue / maxRev) * 100));
                return (
                  <div key={row.month} className="flex h-full flex-1 flex-col justify-end">
                    <div className="mb-1.5 text-center text-[9px] tabular-nums text-[#8C877E]">
                      ₹{(row.revenue / 1000).toFixed(1)}k
                    </div>
                    <div className="flex h-full items-end justify-center">
                      <div style={{ height: `${h}%` }} className="w-7 bg-[#C85A32]" />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-3 text-center text-[10px] uppercase tracking-[0.12em] text-[#8C877E]">
              {data.charts.monthlyRevenue.map((r) => (
                <span key={r.month} className="flex-1">
                  {r.month.slice(2)}
                </span>
              ))}
            </div>
          </div>

          {/* Membership Growth Chart */}
          <div className="border border-[#F2EFE9]/12 bg-[#131311] p-6">
            <div className="border-b border-[#F2EFE9]/10 pb-3">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#8C877E]">
                Acquisition
              </div>
              <div className="mt-1 text-sm font-medium">Membership Growth</div>
            </div>
            <div className="mt-6 flex h-44 items-end gap-3 border-b border-[#F2EFE9]/12 pb-2">
              {data.charts.membershipGrowth.map((row) => {
                const h = Math.max(10, Math.round((row.count / maxGrowth) * 100));
                return (
                  <div key={row.month} className="flex h-full flex-1 flex-col justify-end">
                    <div className="mb-1.5 text-center text-[9px] tabular-nums text-[#8C877E]">
                      {row.count}
                    </div>
                    <div className="flex h-full items-end justify-center">
                      <div style={{ height: `${h}%` }} className="w-7 bg-[#F2EFE9]" />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-3 text-center text-[10px] uppercase tracking-[0.12em] text-[#8C877E]">
              {data.charts.membershipGrowth.map((r) => (
                <span key={r.month} className="flex-1">
                  {r.month.slice(2)}
                </span>
              ))}
            </div>
          </div>

          {/* Attendance Analytics */}
          <div className="border border-[#F2EFE9]/12 bg-[#131311] p-6">
            <div className="border-b border-[#F2EFE9]/10 pb-3">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#8C877E]">
                Floor Utilization
              </div>
              <div className="mt-1 text-sm font-medium">Attendance Analytics</div>
            </div>
            <div className="mt-6 flex h-44 items-end gap-2.5 border-b border-[#F2EFE9]/12 pb-2">
              {data.charts.attendanceAnalytics.map((row) => {
                const h = Math.max(10, Math.round((row.checkIns / maxAtt) * 100));
                return (
                  <div key={row.date} className="flex h-full flex-1 flex-col justify-end">
                    <div className="mb-1.5 text-center text-[9px] tabular-nums text-[#8C877E]">
                      {row.checkIns}
                    </div>
                    <div className="flex h-full items-end justify-center">
                      <div style={{ height: `${h}%` }} className="w-6 bg-[#F2EFE9]/80" />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2.5 text-center text-[10px] tabular-nums text-[#8C877E]">
              {data.charts.attendanceAnalytics.map((r) => (
                <span key={r.date} className="flex-1">
                  {r.date.slice(5)}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom 3 Tables: Recent Registrations, Expirations, Recent Activity */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Recent Registrations */}
          <div className="border border-[#F2EFE9]/12 bg-[#131311] p-6">
            <div className="flex items-center justify-between border-b border-[#F2EFE9]/10 pb-3">
              <span className="text-xs font-semibold uppercase tracking-[0.16em]">
                Recent Registrations
              </span>
              <Link
                to="/admin/members"
                className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-[#C85A32]"
              >
                All <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="mt-3 divide-y divide-[#F2EFE9]/8">
              {data.recentRegistrations.map((m) => (
                <Link
                  key={m.id}
                  to={`/admin/members/${m.id}`}
                  className="flex items-center justify-between py-3 text-xs hover:text-[#C85A32]"
                >
                  <div>
                    <div className="font-medium text-[#F2EFE9]">{m.full_name}</div>
                    <div className="text-[10px] text-[#8C877E]">
                      {m.member_code} · {m.plan_name}
                    </div>
                  </div>
                  <span className="tabular-nums text-[10px] text-[#8C877E]">
                    {m.registration_date}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* Upcoming Expirations */}
          <div className="border border-[#F2EFE9]/12 bg-[#131311] p-6">
            <div className="flex items-center justify-between border-b border-[#F2EFE9]/10 pb-3">
              <span className="text-xs font-semibold uppercase tracking-[0.16em]">
                Expiring Within 14 Days
              </span>
              <Link
                to="/admin/members"
                className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-[#C85A32]"
              >
                Manage <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="mt-3 divide-y divide-[#F2EFE9]/8">
              {data.upcomingExpirations.length === 0 ? (
                <p className="py-4 text-xs text-[#8C877E]">
                  No memberships expiring in the next 14 days.
                </p>
              ) : (
                data.upcomingExpirations.map((m) => (
                  <Link
                    key={m.id}
                    to={`/admin/members/${m.id}`}
                    className="flex items-center justify-between py-3 text-xs hover:text-[#C85A32]"
                  >
                    <div>
                      <div className="font-medium text-[#F2EFE9]">{m.full_name}</div>
                      <div className="text-[10px] text-[#8C877E]">
                        {m.member_code} · {m.plan_name}
                      </div>
                    </div>
                    <span className="tabular-nums text-[10px] font-semibold text-[#C85A32]">
                      {m.membership_expiry}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>

          {/* Recent Activity Log */}
          <div className="border border-[#F2EFE9]/12 bg-[#131311] p-6">
            <div className="border-b border-[#F2EFE9]/10 pb-3 text-xs font-semibold uppercase tracking-[0.16em]">
              Recent Activities
            </div>
            <div className="mt-3 divide-y divide-[#F2EFE9]/8">
              {data.recentActivities.map((act) => (
                <div key={act.id} className="py-3 text-xs">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em]">
                    <span className="text-[#C85A32]">{act.action}</span>
                    <span className="text-[#5A564F]">{act.actor_role}</span>
                  </div>
                  <div className="mt-1 text-[#D8D3C8]">{act.summary}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
