import { useEffect, useState, type FormEvent } from "react";
import { Plus, Trash2, Upload, X } from "lucide-react";
import { apiFetch, uploadImageFile } from "../../lib/api";

interface AdminProgram {
  id: string;
  index_code: string;
  name: string;
  subtitle: string;
  description: string;
  image_url: string;
  duration: string;
  difficulty: string;
  trainer_id: string | null;
  trainer_name: string | null;
  schedule_summary: string;
  cadence: string;
  ratio: string;
  protocol: string[];
  availability: string;
  isPublished: boolean;
}

interface TrainerOption {
  id: string;
  name: string;
}

export function AdminProgramsView() {
  const [programs, setPrograms] = useState<AdminProgram[]>([]);
  const [trainers, setTrainers] = useState<TrainerOption[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    name: "",
    subtitle: "",
    description: "",
    imageUrl: "/images/program-strength.jpg",
    duration: "60 Min",
    difficulty: "All Levels",
    trainerId: "",
    scheduleSummary: "Mon / Wed / Fri · 06:00 PM",
    cadence: "3 Days / Week",
    ratio: "Max 8 Athletes",
    protocolText: "",
    availability: "Open",
    isPublished: true,
  });

  const load = () => {
    apiFetch<{ programs: AdminProgram[] }>("/api/admin/programs").then((r) =>
      setPrograms(r.programs)
    );
  };

  useEffect(() => {
    load();
    apiFetch<{ trainers: TrainerOption[] }>("/api/admin/trainers").then((r) =>
      setTrainers(r.trainers)
    );
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      name: "",
      subtitle: "Structured conditioning & form",
      description: "",
      imageUrl: "/images/program-strength.jpg",
      duration: "60 Min",
      difficulty: "Intermediate",
      trainerId: trainers[0]?.id || "",
      scheduleSummary: "Tue / Thu / Sat · 07:00 AM",
      cadence: "3 Days / Week",
      ratio: "Max 8 Athletes",
      protocolText: "Guided warm-up\nProgressive block work\nCool-down mobility",
      availability: "Open",
      isPublished: true,
    });
    setModalOpen(true);
  };

  const openEdit = (p: AdminProgram) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      subtitle: p.subtitle,
      description: p.description,
      imageUrl: p.image_url,
      duration: p.duration,
      difficulty: p.difficulty,
      trainerId: p.trainer_id || "",
      scheduleSummary: p.schedule_summary,
      cadence: p.cadence,
      ratio: p.ratio,
      protocolText: (p.protocol || []).join("\n"),
      availability: p.availability,
      isPublished: p.isPublished,
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (file?: File) => {
    if (!file) return;
    const url = await uploadImageFile(file);
    setForm((p) => ({ ...p, imageUrl: url }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      subtitle: form.subtitle,
      description: form.description,
      imageUrl: form.imageUrl,
      duration: form.duration,
      difficulty: form.difficulty,
      trainerId: form.trainerId || null,
      scheduleSummary: form.scheduleSummary,
      cadence: form.cadence,
      ratio: form.ratio,
      protocol: form.protocolText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      availability: form.availability,
      isPublished: form.isPublished,
    };

    if (editingId) {
      await apiFetch(`/api/admin/programs/${editingId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setNotice("Program updated — public Programs page synced.");
    } else {
      await apiFetch("/api/admin/programs", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setNotice("Program created — published to public Programs page.");
    }
    setModalOpen(false);
    load();
  };

  const togglePublish = async (p: AdminProgram) => {
    await apiFetch(`/api/admin/programs/${p.id}`, {
      method: "PUT",
      body: JSON.stringify({ isPublished: !p.isPublished }),
    });
    setNotice(
      `Program "${p.name}" ${!p.isPublished ? "published" : "unpublished"}.`
    );
    load();
  };

  const handleDelete = async (p: AdminProgram) => {
    await apiFetch(`/api/admin/programs/${p.id}`, { method: "DELETE" });
    setNotice(`Program "${p.name}" removed.`);
    load();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2EFE9]/12 px-6 py-5 md:px-10">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#8C877E]">
            Live Public Sync · Weight Loss, Strength, HIIT, Yoga & PT
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold leading-none tracking-tight">
            Program Management
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-[#C85A32] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B0B0A] hover:bg-[#F2EFE9]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Program
        </button>
      </div>

      <div className="space-y-6 p-6 md:p-10">
        {notice && (
          <div className="border border-[#C85A32] bg-[#131311] px-4 py-3 text-xs text-[#F2EFE9]">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {programs.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between border border-[#F2EFE9]/12 bg-[#131311]"
            >
              <div>
                <div className="aspect-[16/9] w-full overflow-hidden bg-[#0B0B0A]">
                  <img
                    src={p.image_url}
                    alt={p.name}
                    className="photo-grade h-full w-full object-cover"
                  />
                </div>
                <div className="p-6">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em]">
                    <span className="text-[#C85A32]">
                      {p.index_code} · {p.difficulty} · {p.duration}
                    </span>
                    <span
                      className={`border px-2 py-0.5 ${
                        p.isPublished
                          ? "border-[#F2EFE9]/30 text-[#F2EFE9]"
                          : "border-[#C85A32]/50 text-[#C85A32]"
                      }`}
                    >
                      {p.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                  <h2 className="mt-3 font-display text-3xl text-[#F2EFE9]">{p.name}</h2>
                  <p className="mt-2 text-xs leading-relaxed text-[#8C877E]">
                    {p.description}
                  </p>
                  <div className="mt-4 space-y-1 border-t border-[#F2EFE9]/10 pt-3 text-xs text-[#CFCAC0]">
                    <div>Trainer: {p.trainer_name || "Unassigned"}</div>
                    <div>Schedule: {p.schedule_summary}</div>
                    <div>Availability: {p.availability}</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[#F2EFE9]/10 px-6 py-4">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="border border-[#F2EFE9]/25 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => togglePublish(p)}
                  className="border border-[#F2EFE9]/20 px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#CFCAC0]"
                >
                  {p.isPublished ? "Unpublish" : "Publish"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p)}
                  className="ml-auto inline-flex items-center gap-1 border border-[#C85A32]/40 px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#C85A32]"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0B0B0A]/85 p-4">
          <div className="my-8 w-full max-w-2xl border border-[#F2EFE9]/20 bg-[#131311] p-6">
            <div className="flex items-center justify-between border-b border-[#F2EFE9]/12 pb-3">
              <h2 className="font-display text-2xl">
                {editingId ? "EDIT PROGRAM" : "ADD NEW PROGRAM"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4 text-[#8C877E]" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Program Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. HIIT & Conditioning"
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Subtitle
                </label>
                <input
                  value={form.subtitle}
                  onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Duration
                </label>
                <input
                  value={form.duration}
                  onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Difficulty
                </label>
                <select
                  value={form.difficulty}
                  onChange={(e) => setForm((p) => ({ ...p, difficulty: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                >
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                  <option>All Levels</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Assigned Trainer
                </label>
                <select
                  value={form.trainerId}
                  onChange={(e) => setForm((p) => ({ ...p, trainerId: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                >
                  <option value="">Club Coaching Desk</option>
                  {trainers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Schedule
                </label>
                <input
                  value={form.scheduleSummary}
                  onChange={(e) => setForm((p) => ({ ...p, scheduleSummary: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Availability
                </label>
                <input
                  value={form.availability}
                  onChange={(e) => setForm((p) => ({ ...p, availability: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Program Image Upload
                </label>
                <label className="mt-1.5 flex cursor-pointer items-center gap-2 border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#CFCAC0]">
                  <Upload className="h-3.5 w-3.5 text-[#C85A32]" />
                  <span className="truncate">Upload Image ({form.imageUrl.split("/").pop()})</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Description *
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8C877E]">
                  Key Protocol Bullets (One per line)
                </label>
                <textarea
                  rows={3}
                  value={form.protocolText}
                  onChange={(e) => setForm((p) => ({ ...p, protocolText: e.target.value }))}
                  className="mt-1.5 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#CFCAC0]">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
                />
                Published on Public Website
              </label>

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
                  Save Program
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
