import { useEffect, useState, type FormEvent } from "react";
import { useOutletContext } from "react-router-dom";
import { Download, QrCode, Search } from "lucide-react";
import { apiFetch } from "../../lib/api";
import type { AdminUser } from "./AdminLayout";

interface AttendanceRecord {
  id: number;
  member_id: number;
  member_code: string;
  full_name: string;
  date: string;
  check_in_time: string;
  check_out_time: string | null;
  timing_window: string;
  status_snapshot: string;
  current_member_status: string;
  overridden_by: string | null;
  note: string;
}

export function AdminAttendanceView() {
  const { admin } = useOutletContext<{ admin: AdminUser }>();
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [q, setQ] = useState("");
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [checkInInput, setCheckInInput] = useState("");
  const [qrMode, setQrMode] = useState(false);
  const [timingWindow, setTimingWindow] = useState("5:00 AM – 11:00 AM (Mixed)");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [overridePrompt, setOverridePrompt] = useState<{
    code: string;
    message: string;
    canOverride: boolean;
  } | null>(null);

  const load = () => {
    const params = new URLSearchParams({ period, date });
    if (q) params.set("q", q);
    apiFetch<{ records: AttendanceRecord[] }>(
      `/api/admin/attendance?${params.toString()}`
    ).then((res) => setRecords(res.records));
  };

  useEffect(() => {
    load();
  }, [period, date, q]);

  const submitCheckIn = async (override = false) => {
    setError("");
    setNotice("");
    const val = checkInInput.trim();
    if (!val) return;

    try {
      const payload = qrMode
        ? { qrPayload: val, timingWindow, override }
        : { memberCode: val, timingWindow, override };
      const res = await fetch("/api/admin/attendance/check-in", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresOverride) {
          setOverridePrompt({
            code: val,
            message: data.error,
            canOverride: Boolean(data.canOverride),
          });
          return;
        }
        setError(data.error || "Check-in failed");
        return;
      }
      setOverridePrompt(null);
      setCheckInInput("");
      setNotice(
        `Checked in ${data.memberName} (${data.memberCode}) at ${data.checkInTime}.`
      );
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in failed");
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitCheckIn(false);
  };

  const handleCheckOut = async (id: number) => {
    setError("");
    const res = await apiFetch<{ checkOutTime: string }>(
      `/api/admin/attendance/${id}/check-out`,
      { method: "POST" }
    );
    setNotice(`Member checked out at ${res.checkOutTime}.`);
    load();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2EFE9]/12 px-6 py-5 md:px-10">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#8C877E]">
            Check-In · Check-Out · QR Verification
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold leading-none tracking-tight">
            Attendance Management
          </h1>
        </div>
        <a
          href={`/api/admin/attendance/export?period=${period}&date=${date}`}
          className="inline-flex items-center gap-2 border border-[#F2EFE9]/25 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F2EFE9] hover:border-[#C85A32] hover:text-[#C85A32]"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV Report
        </a>
      </div>

      <div className="space-y-6 p-6 md:p-10">
        {/* Check-In Desk */}
        <div className="border border-[#F2EFE9]/14 bg-[#131311] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2EFE9]/10 pb-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C85A32]">
                Floor Entry Desk
              </div>
              <div className="mt-1 text-sm font-medium">
                {qrMode ? "QR Pass Scanner Check-In" : "Member ID Check-In"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setQrMode((v) => !v);
                setError("");
                setOverridePrompt(null);
              }}
              className={`inline-flex items-center gap-2 border px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] ${
                qrMode
                  ? "border-[#C85A32] bg-[#C85A32] text-[#0B0B0A]"
                  : "border-[#F2EFE9]/25 text-[#F2EFE9]"
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              {qrMode ? "QR Mode Active" : "Switch to QR Check-In"}
            </button>
          </div>

          <form
            onSubmit={handleFormSubmit}
            className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-12"
          >
            <div className="md:col-span-5">
              <input
                type="text"
                required
                value={checkInInput}
                onChange={(e) => setCheckInInput(e.target.value)}
                placeholder={
                  qrMode
                    ? "Scan or paste QR payload (e.g. KADRE:KDR-0184)"
                    : "Enter Member ID (e.g. KDR-0184)"
                }
                className="w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3.5 py-2.5 text-xs text-[#F2EFE9] placeholder-[#5A564F] focus:border-[#C85A32] focus:outline-none"
              />
            </div>
            <div className="md:col-span-4">
              <select
                value={timingWindow}
                onChange={(e) => setTimingWindow(e.target.value)}
                className="w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2.5 text-xs text-[#F2EFE9]"
              >
                <option>5:00 AM – 11:00 AM (Mixed)</option>
                <option>11:00 AM – 2:00 PM (Ladies Only)</option>
                <option>4:00 PM – 11:00 PM (Mixed)</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <button
                type="submit"
                className="w-full bg-[#C85A32] py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#0B0B0A] hover:bg-[#F2EFE9]"
              >
                Check Member In
              </button>
            </div>
          </form>

          {error && (
            <div className="mt-4 border border-[#C85A32] bg-[#0B0B0A] px-4 py-3 text-xs text-[#F2EFE9]">
              {error}
            </div>
          )}
          {notice && (
            <div className="mt-4 border border-[#F2EFE9]/30 bg-[#0B0B0A] px-4 py-3 text-xs text-[#F2EFE9]">
              {notice}
            </div>
          )}

          {overridePrompt && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border border-[#C85A32] bg-[#0B0B0A] p-4 text-xs">
              <div>
                <div className="font-semibold text-[#C85A32]">
                  Membership Eligibility Check Failed
                </div>
                <div className="mt-1 text-[#CFCAC0]">{overridePrompt.message}</div>
              </div>
              {overridePrompt.canOverride && admin.role !== "staff" ? (
                <button
                  type="button"
                  onClick={() => submitCheckIn(true)}
                  className="bg-[#C85A32] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B0B0A]"
                >
                  Override & Check In
                </button>
              ) : (
                <span className="text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Manager / Super Admin override required
                </span>
              )}
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 border border-[#F2EFE9]/12 bg-[#131311] p-4">
          <div className="flex gap-1.5">
            {(["daily", "weekly", "monthly"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`border px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] ${
                  period === p
                    ? "border-[#F2EFE9] bg-[#F2EFE9] text-[#0B0B0A]"
                    : "border-[#F2EFE9]/20 text-[#8C877E]"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
            />
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C877E]" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Filter by ID or name..."
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] py-2 pl-9 pr-3 text-xs text-[#F2EFE9]"
              />
            </div>
          </div>
        </div>

        {/* Attendance Log Table */}
        <div className="overflow-x-auto border border-[#F2EFE9]/12 bg-[#131311]">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#F2EFE9]/12 text-[10px] uppercase tracking-[0.18em] text-[#8C877E]">
                <th className="p-4">Member ID</th>
                <th className="p-4">Member Name</th>
                <th className="p-4">Date</th>
                <th className="p-4">Check-In</th>
                <th className="p-4">Check-Out</th>
                <th className="p-4">Timing Window</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EFE9]/8">
              {records.map((r) => (
                <tr key={r.id} className="hover:bg-[#F2EFE9]/[0.025]">
                  <td className="p-4 tabular-nums font-semibold text-[#C85A32]">
                    {r.member_code}
                  </td>
                  <td className="p-4 font-medium text-[#F2EFE9]">{r.full_name}</td>
                  <td className="p-4 tabular-nums text-[#8C877E]">{r.date}</td>
                  <td className="p-4 tabular-nums text-[#F2EFE9]">{r.check_in_time}</td>
                  <td className="p-4 tabular-nums text-[#CFCAC0]">
                    {r.check_out_time || (
                      <span className="text-[#C85A32]">On Floor</span>
                    )}
                  </td>
                  <td className="p-4 text-[#8C877E]">{r.timing_window}</td>
                  <td className="p-4">
                    <span className="text-[10px] uppercase tracking-[0.14em] text-[#D8D3C8]">
                      {r.status_snapshot}
                      {r.overridden_by ? " · Override" : ""}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    {!r.check_out_time ? (
                      <button
                        type="button"
                        onClick={() => handleCheckOut(r.id)}
                        className="border border-[#F2EFE9]/30 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] hover:border-[#C85A32] hover:bg-[#C85A32] hover:text-[#0B0B0A]"
                      >
                        Check Out
                      </button>
                    ) : (
                      <span className="text-[10px] uppercase text-[#5A564F]">
                        Completed
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
