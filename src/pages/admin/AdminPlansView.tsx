import { useEffect, useState, type FormEvent } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { apiFetch } from "../../lib/api";

interface AdminPlan {
  id: string;
  code: string;
  name: string;
  duration_label: string;
  duration_days: number;
  regular_price: number;
  offer_price: number;
  description: string;
  features: string[];
  pt_sessions: number;
  access_restrictions: string;
  status: "active" | "inactive" | "archived";
  isHighlighted: boolean;
  active_subscribers: number;
  historical_count: number;
}

export function AdminPlansView() {
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    name: "",
    durationLabel: "1 Month",
    durationDays: "30",
    regularPrice: "1500",
    offerPrice: "1000",
    description: "",
    featuresText: "Full gym floor access\nGeneral training guidance",
    ptSessions: "0",
    accessRestrictions: "Mixed & Ladies Only Windows",
    status: "active",
    isHighlighted: false,
  });

  const load = () => {
    apiFetch<{ plans: AdminPlan[] }>("/api/admin/plans").then((r) => setPlans(r.plans));
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      name: "",
      durationLabel: "1 Month",
      durationDays: "30",
      regularPrice: "2000",
      offerPrice: "1500",
      description: "Full access to training floors and conditioning equipment.",
      featuresText: "Full gym floor access\nGeneral training guidance",
      ptSessions: "0",
      accessRestrictions: "Mixed & Ladies Only Windows",
      status: "active",
      isHighlighted: false,
    });
    setModalOpen(true);
  };

  const openEdit = (p: AdminPlan) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      durationLabel: p.duration_label,
      durationDays: String(p.duration_days),
      regularPrice: String(p.regular_price),
      offerPrice: String(p.offer_price),
      description: p.description,
      featuresText: p.features.join("\n"),
      ptSessions: String(p.pt_sessions),
      accessRestrictions: p.access_restrictions,
      status: p.status,
      isHighlighted: p.isHighlighted,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      durationLabel: form.durationLabel,
      durationDays: Number(form.durationDays),
      regularPrice: Number(form.regularPrice),
      offerPrice: Number(form.offerPrice),
      description: form.description,
      features: form.featuresText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      ptSessions: Number(form.ptSessions),
      accessRestrictions: form.accessRestrictions,
      status: form.status,
      isHighlighted: form.isHighlighted,
    };

    if (editingId) {
      await apiFetch(`/api/admin/plans/${editingId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setNotice("Plan updated — live public Membership page synced.");
    } else {
      await apiFetch("/api/admin/plans", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setNotice("New membership plan created — published to public Membership page.");
    }
    setModalOpen(false);
    load();
  };

  const toggleStatus = async (p: AdminPlan) => {
    const next = p.status === "active" ? "inactive" : "active";
    await apiFetch(`/api/admin/plans/${p.id}`, {
      method: "PUT",
      body: JSON.stringify({ status: next }),
    });
    setNotice(`Plan "${p.name}" marked ${next}. Public Membership page updated.`);
    load();
  };

  const handleDelete = async (p: AdminPlan) => {
    const res = await apiFetch<{ archived?: boolean; message?: string }>(
      `/api/admin/plans/${p.id}`,
      { method: "DELETE" }
    );
    setNotice(
      res.message || `Plan "${p.name}" deleted from catalog.`
    );
    load();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2EFE9]/12 px-6 py-5 md:px-10">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#8C877E]">
            Live Public Sync · Preserves Historical Subscriptions
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold leading-none tracking-tight">
            Membership Plan Management
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-[#C85A32] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B0B0A] hover:bg-[#F2EFE9]"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Plan
        </button>
      </div>

      <div className="space-y-6 p-6 md:p-10">
        {notice && (
          <div className="border border-[#C85A32] bg-[#131311] px-4 py-3 text-xs text-[#F2EFE9]">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((p) => (
            <div
              key={p.id}
              className={`flex flex-col justify-between border bg-[#131311] p-6 ${
                p.isHighlighted ? "border-[#C85A32]" : "border-[#F2EFE9]/14"
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em]">
                  <span className="text-[#C85A32]">
                    {p.code} {p.isHighlighted ? "· HIGHLIGHTED" : ""}
                  </span>
                  <span
                    className={`border px-2 py-0.5 ${
                      p.status === "active"
                        ? "border-[#F2EFE9]/30 text-[#F2EFE9]"
                        : "border-[#C85A32]/50 text-[#C85A32]"
                    }`}
                  >
                    {p.status}
                  </span>
                </div>

                <h2 className="mt-4 font-display text-3xl text-[#F2EFE9]">{p.name}</h2>

                <div className="mt-3 flex items-baseline gap-3 tabular-nums">
                  <span className="font-display text-4xl text-[#F2EFE9]">
                    ₹{p.offer_price.toLocaleString("en-IN")}
                  </span>
                  <span className="text-xs text-[#8C877E] line-through">
                    ₹{p.regular_price.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[10px] uppercase text-[#C85A32]">
                    {p.duration_days} Days · {p.pt_sessions} PT
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#8C877E]">
                  {p.description}
                </p>

                <div className="mt-4 border-t border-[#F2EFE9]/10 pt-3 text-[11px] text-[#CFCAC0]">
                  Access: {p.access_restrictions}
                </div>
                <div className="mt-1 text-[11px] tabular-nums text-[#8C877E]">
                  Active Members: {p.active_subscribers} · Historical Records:{" "}
                  {p.historical_count}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-2 border-t border-[#F2EFE9]/10 pt-4">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="border border-[#F2EFE9]/25 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] hover:border-[#F2EFE9]"
                >
                  Edit
                </button>
                {p.status !== "archived" && (
                  <button
                    type="button"
                    onClick={() => toggleStatus(p)}
                    className="border border-[#F2EFE9]/20 px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#CFCAC0] hover:border-[#C85A32]"
                  >
                    {p.status === "active" ? "Deactivate" : "Activate"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(p)}
                  className="ml-auto inline-flex items-center gap-1 border border-[#C85A32]/40 px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#C85A32] hover:bg-[#C85A32] hover:text-[#0B0B0A]"
                >
                  <Trash2 className="h-3 w-3" />
                  {p.historical_count > 0 ? "Archive" : "Delete"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0B0B0A]/85 p-4">
          <div className="my-8 w-full max-w-xl border border-[#F2EFE9]/20 bg-[#131311] p-6">
            <div className="flex items-center justify-between border-b border-[#F2EFE9]/12 pb-3">
              <h2 className="font-display text-2xl">
                {editingId ? "EDIT MEMBERSHIP PLAN" : "CREATE MEMBERSHIP PLAN"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4 text-[#8C877E]" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Plan Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. 9 Months"
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Duration Label *
                </label>
                <input
                  required
                  value={form.durationLabel}
                  onChange={(e) => setForm((p) => ({ ...p, durationLabel: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Regular Price (₹)
                </label>
                <input
                  type="number"
                  required
                  value={form.regularPrice}
                  onChange={(e) => setForm((p) => ({ ...p, regularPrice: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Offer / Discounted Price (₹) *
                </label>
                <input
                  type="number"
                  required
                  value={form.offerPrice}
                  onChange={(e) => setForm((p) => ({ ...p, offerPrice: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Duration (Days) *
                </label>
                <input
                  type="number"
                  required
                  value={form.durationDays}
                  onChange={(e) => setForm((p) => ({ ...p, durationDays: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  PT Sessions Included
                </label>
                <input
                  type="number"
                  value={form.ptSessions}
                  onChange={(e) => setForm((p) => ({ ...p, ptSessions: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Access Restrictions
                </label>
                <input
                  value={form.accessRestrictions}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, accessRestrictions: e.target.value }))
                  }
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Features (One per line)
                </label>
                <textarea
                  rows={4}
                  value={form.featuresText}
                  onChange={(e) => setForm((p) => ({ ...p, featuresText: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#CFCAC0]">
                <input
                  type="checkbox"
                  checked={form.isHighlighted}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, isHighlighted: e.target.checked }))
                  }
                />
                Highlight as Featured Plan
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              >
                <option value="active">Active (Visible on Public Site)</option>
                <option value="inactive">Inactive (Hidden)</option>
              </select>

              <div className="flex justify-end gap-3 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="border border-[#F2EFE9]/20 px-4 py-2 text-xs uppercase text-[#8C877E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#C85A32] px-6 py-2 text-xs font-semibold uppercase text-[#0B0B0A]"
                >
                  Save & Publish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
