import { useEffect, useState, type FormEvent } from "react";
import { useOutletContext } from "react-router-dom";
import { apiFetch } from "../../lib/api";
import type { AdminRole, AdminUser } from "./AdminLayout";

interface InquiryRow {
  id: number;
  type: string;
  name: string;
  email: string;
  phone: string;
  target_selection: string;
  timing_window: string;
  notes: string;
  status: "New" | "Contacted" | "Converted";
  created_at: string;
}

interface StaffRow {
  id: number;
  email: string;
  name: string;
  role: AdminRole;
  status: string;
  created_at: string;
}

export function AdminAccessView() {
  const { admin } = useOutletContext<{ admin: AdminUser }>();
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [newStaff, setNewStaff] = useState({
    name: "",
    email: "",
    role: "staff" as AdminRole,
    password: "",
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = () => {
    apiFetch<{ inquiries: InquiryRow[] }>("/api/admin/inquiries").then((r) =>
      setInquiries(r.inquiries)
    );
    if (admin.role === "super_admin") {
      apiFetch<{ staff: StaffRow[] }>("/api/admin/staff").then((r) =>
        setStaff(r.staff)
      );
    }
  };

  useEffect(() => {
    load();
  }, [admin.role]);

  const updateInquiryStatus = async (id: number, status: string) => {
    await apiFetch(`/api/admin/inquiries/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    load();
  };

  const handleCreateStaff = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/admin/staff", {
        method: "POST",
        body: JSON.stringify(newStaff),
      });
      setNewStaff({ name: "", email: "", role: "staff", password: "" });
      setNotice("Administrator account created.");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create account");
    }
  };

  return (
    <div>
      <div className="border-b border-[#F2EFE9]/12 px-6 py-5 md:px-10">
        <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#8C877E]">
          Public Leads & Role-Based Administration
        </div>
        <h1 className="mt-1 font-display text-2xl font-semibold leading-none tracking-tight">
          Inquiries & Access Control
        </h1>
      </div>

      <div className="space-y-8 p-6 md:p-10">
        {/* Public Inquiries Table */}
        <div className="border border-[#F2EFE9]/12 bg-[#131311] p-6">
          <div className="border-b border-[#F2EFE9]/10 pb-3 text-xs font-semibold uppercase tracking-[0.16em]">
            Website Membership & Consult Inquiries ({inquiries.length})
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#F2EFE9]/10 text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  <th className="py-2.5">Type</th>
                  <th className="py-2.5">Applicant</th>
                  <th className="py-2.5">Target Plan / Coach</th>
                  <th className="py-2.5">Timing / Notes</th>
                  <th className="py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE9]/8">
                {inquiries.map((inq) => (
                  <tr key={inq.id}>
                    <td className="py-3.5 uppercase text-[#C85A32]">{inq.type}</td>
                    <td className="py-3.5">
                      <div className="font-medium text-[#F2EFE9]">{inq.name}</div>
                      <div className="text-[10px] text-[#8C877E]">
                        {inq.email} {inq.phone ? `· ${inq.phone}` : ""}
                      </div>
                    </td>
                    <td className="py-3.5 text-[#CFCAC0]">{inq.target_selection}</td>
                    <td className="py-3.5 text-[#8C877E]">
                      {inq.timing_window || inq.notes || "—"}
                    </td>
                    <td className="py-3.5 text-right">
                      <select
                        value={inq.status}
                        onChange={(e) => updateInquiryStatus(inq.id, e.target.value)}
                        className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-2.5 py-1 text-[11px] text-[#F2EFE9]"
                      >
                        <option value="New">New</option>
                        <option value="Contacted">Contacted</option>
                        <option value="Converted">Converted</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Super Admin Role Management */}
        {admin.role === "super_admin" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="border border-[#F2EFE9]/12 bg-[#131311] p-6 lg:col-span-7">
              <div className="border-b border-[#F2EFE9]/10 pb-3 text-xs font-semibold uppercase tracking-[0.16em]">
                Administrator Accounts & Permissions
              </div>
              <div className="mt-4 divide-y divide-[#F2EFE9]/8">
                {staff.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-3.5 text-xs">
                    <div>
                      <div className="font-medium text-[#F2EFE9]">{s.name}</div>
                      <div className="text-[10px] text-[#8C877E]">{s.email}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="border border-[#C85A32]/50 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#C85A32]">
                        {s.role.replace("_", " ")}
                      </span>
                      <span className="text-[10px] uppercase text-[#8C877E]">{s.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-[#F2EFE9]/12 bg-[#131311] p-6 lg:col-span-5">
              <div className="border-b border-[#F2EFE9]/10 pb-3 text-xs font-semibold uppercase tracking-[0.16em]">
                Provision New Admin / Staff
              </div>
              {error && (
                <div className="mt-3 border border-[#C85A32] p-2.5 text-xs text-[#F2EFE9]">
                  {error}
                </div>
              )}
              {notice && (
                <div className="mt-3 border border-[#F2EFE9]/30 p-2.5 text-xs text-[#F2EFE9]">
                  {notice}
                </div>
              )}
              <form onSubmit={handleCreateStaff} className="mt-4 space-y-3">
                <input
                  required
                  placeholder="Full Name"
                  value={newStaff.name}
                  onChange={(e) => setNewStaff((p) => ({ ...p, name: e.target.value }))}
                  className="w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
                <input
                  required
                  type="email"
                  placeholder="Email (e.g. desk@kadrefitness.com)"
                  value={newStaff.email}
                  onChange={(e) => setNewStaff((p) => ({ ...p, email: e.target.value }))}
                  className="w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
                <select
                  value={newStaff.role}
                  onChange={(e) =>
                    setNewStaff((p) => ({ ...p, role: e.target.value as AdminRole }))
                  }
                  className="w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                >
                  <option value="staff">Staff (Attendance & View Members)</option>
                  <option value="gym_manager">Gym Manager (Operations)</option>
                  <option value="super_admin">Super Admin (Full Access)</option>
                </select>
                <input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Initial Password (min 8 chars)"
                  value={newStaff.password}
                  onChange={(e) => setNewStaff((p) => ({ ...p, password: e.target.value }))}
                  className="w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
                <button
                  type="submit"
                  className="w-full bg-[#C85A32] py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#0B0B0A]"
                >
                  Create Admin Account
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
