import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Search, Upload, X } from "lucide-react";
import { apiFetch, uploadImageFile } from "../../lib/api";
import type { AdminUser } from "./AdminLayout";

interface MemberRow {
  id: number;
  member_code: string;
  full_name: string;
  photo_url: string;
  email: string;
  phone: string;
  age: number;
  gender: string;
  emergency_contact: string;
  registration_date: string;
  plan_id: string;
  plan_name: string;
  plan_price: number;
  membership_start: string;
  membership_expiry: string;
  status: "Active" | "Expired" | "Pending" | "Suspended";
  timing_window: string;
  enrolled_program_id: string;
  program_name: string;
}

interface PlanOption {
  id: string;
  name: string;
  offer_price: number;
  status: string;
}

interface ProgramOption {
  id: string;
  name: string;
}

export function AdminMembersView() {
  const { id } = useParams();
  if (id) {
    return <MemberProfileDetail memberId={id} />;
  }
  return <MembersDirectory />;
}

function MembersDirectory() {
  const { admin } = useOutletContext<{ admin: AdminUser }>();
  const navigate = useNavigate();
  const canEdit = admin.role !== "staff";

  const [members, setMembers] = useState<MemberRow[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [planFilter, setPlanFilter] = useState("All");
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    age: "28",
    gender: "Male",
    emergencyContact: "",
    photoUrl: "/images/trainer-1.jpg",
    planId: "6-months",
    timingWindow: "5:00 AM – 11:00 AM (Mixed)",
    enrolledProgramId: "strength-training",
    paymentStatus: "Paid",
    paymentMethod: "UPI",
  });

  const loadData = () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter !== "All") params.set("status", statusFilter);
    if (planFilter !== "All") params.set("planId", planFilter);
    apiFetch<{ members: MemberRow[] }>(`/api/admin/members?${params.toString()}`)
      .then((res) => setMembers(res.members))
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    loadData();
  }, [q, statusFilter, planFilter]);

  useEffect(() => {
    apiFetch<{ plans: PlanOption[] }>("/api/admin/plans").then((r) => setPlans(r.plans));
    apiFetch<{ programs: ProgramOption[] }>("/api/admin/programs").then((r) =>
      setPrograms(r.programs)
    );
  }, []);

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return;
    try {
      const url = await uploadImageFile(file);
      setForm((p) => ({ ...p, photoUrl: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiFetch<{ id: number }>("/api/admin/members", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setShowAdd(false);
      navigate(`/admin/members/${res.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create member");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2EFE9]/12 px-6 py-5 md:px-10">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#8C877E]">
            Directory & Entitlements
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold leading-none tracking-tight">
            Member Management ({members.length})
          </h1>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 bg-[#C85A32] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B0B0A] hover:bg-[#F2EFE9]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Member
          </button>
        )}
      </div>

      <div className="space-y-6 p-6 md:p-10">
        {error && (
          <div className="border border-[#C85A32] bg-[#131311] px-4 py-3 text-xs text-[#F2EFE9]">
            {error}
          </div>
        )}

        {/* Search & Filters */}
        <div className="grid grid-cols-1 gap-3 border border-[#F2EFE9]/12 bg-[#131311] p-4 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C877E]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by Member ID, name, email, or phone..."
              className="w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] py-2 pl-9 pr-3 text-xs text-[#F2EFE9] placeholder-[#5A564F] focus:border-[#C85A32] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9] focus:border-[#C85A32] focus:outline-none"
            >
              <option value="All">Status: All</option>
              <option value="Active">Active</option>
              <option value="Expired">Expired</option>
              <option value="Pending">Pending</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9] focus:border-[#C85A32] focus:outline-none"
            >
              <option value="All">Plan: All</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Members Table */}
        <div className="overflow-x-auto border border-[#F2EFE9]/12 bg-[#131311]">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#F2EFE9]/12 text-[10px] uppercase tracking-[0.18em] text-[#8C877E]">
                <th className="p-4">Member</th>
                <th className="p-4">Plan</th>
                <th className="p-4">Timing Window</th>
                <th className="p-4">Expiry</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EFE9]/8">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-[#F2EFE9]/[0.03]">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={m.photo_url}
                        alt={m.full_name}
                        className="h-9 w-9 object-cover object-top"
                      />
                      <div>
                        <div className="font-medium text-[#F2EFE9]">{m.full_name}</div>
                        <div className="text-[10px] text-[#8C877E]">
                          {m.member_code} · {m.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="text-[#F2EFE9]">{m.plan_name || "—"}</div>
                    <div className="text-[10px] text-[#8C877E]">{m.program_name}</div>
                  </td>
                  <td className="p-4 text-[#CFCAC0]">{m.timing_window}</td>
                  <td className="p-4 tabular-nums text-[#CFCAC0]">
                    {m.membership_expiry}
                  </td>
                  <td className="p-4">
                    <span
                      className={`inline-block border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                        m.status === "Active"
                          ? "border-[#F2EFE9]/30 text-[#F2EFE9]"
                          : "border-[#C85A32]/60 text-[#C85A32]"
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <Link
                      to={`/admin/members/${m.id}`}
                      className="border border-[#F2EFE9]/25 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2EFE9] hover:border-[#C85A32] hover:text-[#C85A32]"
                    >
                      Open Profile
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Member Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0B0B0A]/85 p-4">
          <div className="my-8 w-full max-w-2xl border border-[#F2EFE9]/20 bg-[#131311] p-6">
            <div className="flex items-center justify-between border-b border-[#F2EFE9]/12 pb-4">
              <h2 className="font-display text-2xl tracking-[0.04em]">
                REGISTER NEW MEMBER
              </h2>
              <button type="button" onClick={() => setShowAdd(false)} className="text-[#8C877E] hover:text-[#F2EFE9]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Full Name *
                </label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Phone *
                </label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                    Age
                  </label>
                  <input
                    type="number"
                    value={form.age}
                    onChange={(e) => setForm((p) => ({ ...p, age: e.target.value }))}
                    className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                    Gender
                  </label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
                    className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                  >
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Emergency Contact
                </label>
                <input
                  value={form.emergencyContact}
                  onChange={(e) => setForm((p) => ({ ...p, emergencyContact: e.target.value }))}
                  placeholder="Name · Phone"
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Profile Photo Upload
                </label>
                <label className="mt-1.5 flex cursor-pointer items-center gap-2 border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#CFCAC0]">
                  <Upload className="h-3.5 w-3.5 text-[#C85A32]" />
                  <span className="truncate">Upload Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Membership Plan
                </label>
                <select
                  value={form.planId}
                  onChange={(e) => setForm((p) => ({ ...p, planId: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                >
                  {plans
                    .filter((p) => p.status === "active")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — ₹{p.offer_price}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Floor Timing Window
                </label>
                <select
                  value={form.timingWindow}
                  onChange={(e) => setForm((p) => ({ ...p, timingWindow: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                >
                  <option>5:00 AM – 11:00 AM (Mixed)</option>
                  <option>11:00 AM – 2:00 PM (Ladies Only)</option>
                  <option>4:00 PM – 11:00 PM (Mixed)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Assigned Program
                </label>
                <select
                  value={form.enrolledProgramId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, enrolledProgramId: e.target.value }))
                  }
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                >
                  {programs.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                    Payment
                  </label>
                  <select
                    value={form.paymentStatus}
                    onChange={(e) => setForm((p) => ({ ...p, paymentStatus: e.target.value }))}
                    className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                    Method
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                    className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                  >
                    <option>UPI</option>
                    <option>Card</option>
                    <option>Cash</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="border border-[#F2EFE9]/20 px-4 py-2 text-xs uppercase tracking-[0.14em] text-[#8C877E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#C85A32] px-6 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#0B0B0A]"
                >
                  Save Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function MemberProfileDetail({ memberId }: { memberId: string }) {
  const { admin } = useOutletContext<{ admin: AdminUser }>();
  const navigate = useNavigate();
  const canEdit = admin.role !== "staff";

  const [detail, setDetail] = useState<{
    member: MemberRow;
    membershipHistory: Array<Record<string, unknown>>;
    payments: Array<Record<string, unknown>>;
    attendanceHistory: Array<Record<string, unknown>>;
    qrDataUrl: string;
  } | null>(null);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [tab, setTab] = useState<"membership" | "payments" | "attendance">("membership");
  const [editing, setEditing] = useState(false);
  const [planAction, setPlanAction] = useState<{
    open: boolean;
    action: "renewed" | "upgraded" | "downgraded" | "assigned";
    planId: string;
  }>({ open: false, action: "renewed", planId: "6-months" });
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  const load = () => {
    apiFetch<NonNullable<typeof detail>>(`/api/admin/members/${memberId}`).then((res) => {
      setDetail(res);
      setPlanAction((p) => ({ ...p, planId: res.member.plan_id || "6-months" }));
      setEditForm({
        fullName: res.member.full_name,
        email: res.member.email,
        phone: res.member.phone,
        age: String(res.member.age),
        gender: res.member.gender,
        emergencyContact: res.member.emergency_contact,
        status: res.member.status,
        timingWindow: res.member.timing_window,
        enrolledProgramId: res.member.enrolled_program_id || "",
      });
    });
  };

  useEffect(() => {
    load();
    apiFetch<{ plans: PlanOption[] }>("/api/admin/plans").then((r) => setPlans(r.plans));
    apiFetch<{ programs: ProgramOption[] }>("/api/admin/programs").then((r) =>
      setPrograms(r.programs)
    );
  }, [memberId]);

  if (!detail) {
    return (
      <div className="p-8 text-xs uppercase tracking-[0.2em] text-[#8C877E]">
        Loading member profile...
      </div>
    );
  }

  const { member, membershipHistory, payments, attendanceHistory, qrDataUrl } = detail;

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch(`/api/admin/members/${member.id}`, {
      method: "PUT",
      body: JSON.stringify(editForm),
    });
    setEditing(false);
    setMessage("Member profile updated.");
    load();
  };

  const handlePlanSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch(`/api/admin/members/${member.id}/plan`, {
      method: "POST",
      body: JSON.stringify({
        planId: planAction.planId,
        action: planAction.action,
        paymentMethod: "UPI",
        paymentStatus: "Paid",
      }),
    });
    setPlanAction((p) => ({ ...p, open: false }));
    setMessage(`Membership ${planAction.action} successfully.`);
    load();
  };

  const handleSettlePayment = async (paymentId: number) => {
    await apiFetch(`/api/admin/members/${member.id}/payments`, {
      method: "POST",
      body: JSON.stringify({ paymentId }),
    });
    setMessage("Payment marked Paid.");
    load();
  };

  const handleDeactivateOrDelete = async (mode: "deactivate" | "delete") => {
    await apiFetch(`/api/admin/members/${member.id}?mode=${mode}`, {
      method: "DELETE",
    });
    if (mode === "delete") {
      navigate("/admin/members");
      return;
    }
    setMessage("Member suspended.");
    load();
  };

  return (
    <div className="p-6 md:p-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2EFE9]/12 pb-6">
        <Link
          to="/admin/members"
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#8C877E] hover:text-[#F2EFE9]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Members
        </Link>

        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="border border-[#F2EFE9]/25 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] hover:border-[#F2EFE9]"
            >
              {editing ? "Close Edit" : "Edit Profile"}
            </button>
            <button
              type="button"
              onClick={() => setPlanAction((p) => ({ ...p, open: true, action: "renewed" }))}
              className="bg-[#C85A32] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B0B0A]"
            >
              Renew / Change Plan
            </button>
            <button
              type="button"
              onClick={() => handleDeactivateOrDelete("deactivate")}
              className="border border-[#C85A32]/60 px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[#C85A32]"
            >
              Suspend
            </button>
            {admin.role === "super_admin" && (
              <button
                type="button"
                onClick={() => handleDeactivateOrDelete("delete")}
                className="border border-[#F2EFE9]/20 px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[#8C877E] hover:border-[#C85A32] hover:text-[#C85A32]"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>

      {message && (
        <div className="mt-5 border border-[#C85A32] bg-[#131311] px-4 py-3 text-xs text-[#F2EFE9]">
          {message}
        </div>
      )}

      {/* Profile Header Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="border border-[#F2EFE9]/12 bg-[#131311] p-6 lg:col-span-8">
          <div className="flex flex-col gap-6 sm:flex-row">
            <img
              src={member.photo_url}
              alt={member.full_name}
              className="h-32 w-28 shrink-0 object-cover object-top"
            />
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C85A32]">
                  {member.member_code}
                </span>
                <span className="border border-[#F2EFE9]/25 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.16em]">
                  {member.status}
                </span>
              </div>
              <h1 className="mt-2 font-display text-4xl leading-none tracking-[0.02em]">
                {member.full_name}
              </h1>
              <div className="mt-4 grid grid-cols-1 gap-2 text-xs text-[#CFCAC0] sm:grid-cols-2">
                <div>Email: {member.email}</div>
                <div>Phone: {member.phone}</div>
                <div>
                  Age / Gender: {member.age} · {member.gender}
                </div>
                <div>Registered: {member.registration_date}</div>
                <div>Emergency: {member.emergency_contact}</div>
                <div>Timing: {member.timing_window}</div>
                <div>Plan: {member.plan_name}</div>
                <div>
                  Valid: {member.membership_start} →{" "}
                  <strong className="text-[#C85A32]">{member.membership_expiry}</strong>
                </div>
              </div>
            </div>
          </div>

          {editing && (
            <form
              onSubmit={handleSaveEdit}
              className="mt-6 grid grid-cols-1 gap-4 border-t border-[#F2EFE9]/12 pt-6 sm:grid-cols-2"
            >
              <input
                value={editForm.fullName}
                onChange={(e) => setEditForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Full Name"
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              />
              <input
                value={editForm.phone}
                onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="Phone"
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              />
              <input
                value={editForm.emergencyContact}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, emergencyContact: e.target.value }))
                }
                placeholder="Emergency Contact"
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              />
              <select
                value={editForm.status}
                onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              >
                <option value="Active">Active</option>
                <option value="Expired">Expired</option>
                <option value="Pending">Pending</option>
                <option value="Suspended">Suspended</option>
              </select>
              <select
                value={editForm.timingWindow}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, timingWindow: e.target.value }))
                }
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              >
                <option>5:00 AM – 11:00 AM (Mixed)</option>
                <option>11:00 AM – 2:00 PM (Ladies Only)</option>
                <option>4:00 PM – 11:00 PM (Mixed)</option>
              </select>
              <select
                value={editForm.enrolledProgramId}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, enrolledProgramId: e.target.value }))
                }
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              >
                {programs.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name}
                  </option>
                ))}
              </select>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  className="bg-[#F2EFE9] px-5 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#0B0B0A]"
                >
                  Save Changes
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Member QR Badge */}
        <div className="flex flex-col items-center justify-center border border-[#F2EFE9]/12 bg-[#131311] p-6 text-center lg:col-span-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C85A32]">
            QR Check-In Pass
          </div>
          <img
            src={qrDataUrl}
            alt={`QR Pass for ${member.member_code}`}
            className="mt-4 h-36 w-36 border border-[#F2EFE9]/20 p-1 bg-[#F2EFE9]"
          />
          <div className="mt-3 text-xs font-medium text-[#F2EFE9]">
            KADRE:{member.member_code}
          </div>
          <p className="mt-1 text-[11px] text-[#8C877E]">
            Scan at Attendance Desk for instant validation
          </p>
        </div>
      </div>

      {/* Plan Assignment / Renewal Modal */}
      {planAction.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0B0A]/85 p-4">
          <div className="w-full max-w-md border border-[#F2EFE9]/20 bg-[#131311] p-6">
            <div className="flex items-center justify-between border-b border-[#F2EFE9]/12 pb-3">
              <h2 className="font-display text-2xl">UPDATE MEMBERSHIP PLAN</h2>
              <button
                type="button"
                onClick={() => setPlanAction((p) => ({ ...p, open: false }))}
              >
                <X className="h-4 w-4 text-[#8C877E]" />
              </button>
            </div>
            <form onSubmit={handlePlanSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Action
                </label>
                <select
                  value={planAction.action}
                  onChange={(e) =>
                    setPlanAction((p) => ({
                      ...p,
                      action: e.target.value as typeof planAction.action,
                    }))
                  }
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                >
                  <option value="renewed">Renew Membership</option>
                  <option value="upgraded">Upgrade Plan</option>
                  <option value="downgraded">Downgrade Plan</option>
                  <option value="assigned">Assign Plan</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Select Plan
                </label>
                <select
                  value={planAction.planId}
                  onChange={(e) =>
                    setPlanAction((p) => ({ ...p, planId: e.target.value }))
                  }
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                >
                  {plans
                    .filter((p) => p.status === "active")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — ₹{p.offer_price}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPlanAction((p) => ({ ...p, open: false }))}
                  className="border border-[#F2EFE9]/20 px-4 py-2 text-xs uppercase text-[#8C877E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#C85A32] px-5 py-2 text-xs font-semibold uppercase text-[#0B0B0A]"
                >
                  Confirm & Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Tabs */}
      <div className="mt-8 border border-[#F2EFE9]/12 bg-[#131311]">
        <div className="flex border-b border-[#F2EFE9]/12">
          {[
            { id: "membership", label: `Membership History (${membershipHistory.length})` },
            { id: "payments", label: `Payment History (${payments.length})` },
            { id: "attendance", label: `Attendance History (${attendanceHistory.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] ${
                tab === t.id
                  ? "border-b-2 border-[#C85A32] text-[#F2EFE9]"
                  : "text-[#8C877E] hover:text-[#F2EFE9]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-x-auto">
          {tab === "membership" && (
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#F2EFE9]/10 text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  <th className="py-2.5">Action</th>
                  <th className="py-2.5">Plan Snapshot</th>
                  <th className="py-2.5">Paid</th>
                  <th className="py-2.5">Start</th>
                  <th className="py-2.5">Expiry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE9]/8">
                {membershipHistory.map((h) => (
                  <tr key={String(h.id)}>
                    <td className="py-3 uppercase text-[#C85A32]">{String(h.action)}</td>
                    <td className="py-3 text-[#F2EFE9]">{String(h.plan_name_snapshot)}</td>
                    <td className="py-3 tabular-nums">₹{Number(h.price_paid).toLocaleString("en-IN")}</td>
                    <td className="py-3 tabular-nums text-[#8C877E]">{String(h.start_date)}</td>
                    <td className="py-3 tabular-nums text-[#8C877E]">{String(h.expiry_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "payments" && (
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#F2EFE9]/10 text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  <th className="py-2.5">Reference</th>
                  <th className="py-2.5">Plan</th>
                  <th className="py-2.5">Amount</th>
                  <th className="py-2.5">Method</th>
                  <th className="py-2.5">Date</th>
                  <th className="py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE9]/8">
                {payments.map((p) => (
                  <tr key={String(p.id)}>
                    <td className="py-3 tabular-nums text-[#8C877E]">{String(p.reference_code)}</td>
                    <td className="py-3 text-[#F2EFE9]">{String(p.plan_name_snapshot)}</td>
                    <td className="py-3 tabular-nums">₹{Number(p.amount).toLocaleString("en-IN")}</td>
                    <td className="py-3 text-[#CFCAC0]">{String(p.method)}</td>
                    <td className="py-3 tabular-nums text-[#8C877E]">{String(p.paid_at)}</td>
                    <td className="py-3 text-right">
                      {p.status === "Pending" && canEdit ? (
                        <button
                          type="button"
                          onClick={() => handleSettlePayment(Number(p.id))}
                          className="bg-[#C85A32] px-2.5 py-1 text-[10px] font-semibold uppercase text-[#0B0B0A]"
                        >
                          Mark Paid
                        </button>
                      ) : (
                        <span className="text-[10px] uppercase tracking-[0.14em] text-[#F2EFE9]">
                          {String(p.status)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "attendance" && (
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#F2EFE9]/10 text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  <th className="py-2.5">Date</th>
                  <th className="py-2.5">Check-In</th>
                  <th className="py-2.5">Check-Out</th>
                  <th className="py-2.5">Timing Window</th>
                  <th className="py-2.5 text-right">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE9]/8">
                {attendanceHistory.map((a) => (
                  <tr key={String(a.id)}>
                    <td className="py-3 tabular-nums text-[#8C877E]">{String(a.date)}</td>
                    <td className="py-3 tabular-nums text-[#F2EFE9]">{String(a.check_in_time)}</td>
                    <td className="py-3 tabular-nums text-[#CFCAC0]">
                      {a.check_out_time ? String(a.check_out_time) : "Active"}
                    </td>
                    <td className="py-3 text-[#CFCAC0]">{String(a.timing_window)}</td>
                    <td className="py-3 text-right text-[#8C877E]">
                      {a.overridden_by ? `Override (${a.overridden_by})` : String(a.note || "—")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
