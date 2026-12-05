import { useEffect, useState, type FormEvent } from "react";
import { Plus, Trash2, Upload, X } from "lucide-react";
import { apiFetch, uploadImageFile } from "../../lib/api";

interface AdminTrainer {
  id: string;
  name: string;
  role: string;
  specialization: string;
  experience: string;
  credentials: string;
  bio: string;
  focusAreas: string[];
  availability: string;
  photo_url: string;
  status: "active" | "inactive";
}

export function AdminTrainersView() {
  const [trainers, setTrainers] = useState<AdminTrainer[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    name: "",
    role: "",
    specialization: "",
    experience: "8 Years Coaching",
    credentials: "",
    bio: "",
    focusText: "",
    availability: "5:00 AM – 11:00 AM · 4:00 PM – 11:00 PM (Mixed)",
    photoUrl: "/images/trainer-1.jpg",
    status: "active",
  });

  const load = () => {
    apiFetch<{ trainers: AdminTrainer[] }>("/api/admin/trainers").then((r) =>
      setTrainers(r.trainers)
    );
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      name: "",
      role: "Strength & Conditioning Coach",
      specialization: "General Training & Weight Loss",
      experience: "6 Years Coaching",
      credentials: "CSCS · Certified Coach",
      bio: "",
      focusText: "General Training\nWeight Loss\nForm Mechanics",
      availability: "5:00 AM – 11:00 AM · 4:00 PM – 11:00 PM (Mixed)",
      photoUrl: "/images/trainer-1.jpg",
      status: "active",
    });
    setModalOpen(true);
  };

  const openEdit = (t: AdminTrainer) => {
    setEditingId(t.id);
    setForm({
      name: t.name,
      role: t.role,
      specialization: t.specialization,
      experience: t.experience,
      credentials: t.credentials,
      bio: t.bio,
      focusText: (t.focusAreas || []).join("\n"),
      availability: t.availability,
      photoUrl: t.photo_url,
      status: t.status,
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return;
    const url = await uploadImageFile(file);
    setForm((p) => ({ ...p, photoUrl: url }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      role: form.role,
      specialization: form.specialization,
      experience: form.experience,
      credentials: form.credentials,
      bio: form.bio,
      focusAreas: form.focusText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      availability: form.availability,
      photoUrl: form.photoUrl,
      status: form.status,
    };

    if (editingId) {
      await apiFetch(`/api/admin/trainers/${editingId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setNotice("Trainer updated — public Trainers page synced.");
    } else {
      await apiFetch("/api/admin/trainers", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setNotice("Trainer added — live on public Trainers page.");
    }
    setModalOpen(false);
    load();
  };

  const handleDelete = async (t: AdminTrainer) => {
    await apiFetch(`/api/admin/trainers/${t.id}`, { method: "DELETE" });
    setNotice(`Trainer "${t.name}" removed.`);
    load();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2EFE9]/12 px-6 py-5 md:px-10">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#8C877E]">
            Live Public Sync · Coaching Directorate
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold leading-none tracking-tight">
            Trainer Management
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-[#C85A32] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B0B0A] hover:bg-[#F2EFE9]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Trainer
        </button>
      </div>

      <div className="space-y-6 p-6 md:p-10">
        {notice && (
          <div className="border border-[#C85A32] bg-[#131311] px-4 py-3 text-xs text-[#F2EFE9]">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {trainers.map((t) => (
            <div
              key={t.id}
              className="flex flex-col justify-between border border-[#F2EFE9]/12 bg-[#131311]"
            >
              <div>
                <div className="aspect-[3/4] w-full overflow-hidden bg-[#0B0B0A]">
                  <img
                    src={t.photo_url}
                    alt={t.name}
                    className="photo-grade h-full w-full object-cover object-top"
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em]">
                    <span className="text-[#C85A32]">{t.experience}</span>
                    <span className="text-[#8C877E]">{t.status}</span>
                  </div>
                  <h2 className="mt-2 font-display text-3xl text-[#F2EFE9]">{t.name}</h2>
                  <div className="text-xs font-medium text-[#D8D3C8]">{t.role}</div>
                  <div className="mt-1 text-xs text-[#8C877E]">{t.specialization}</div>
                  <div className="mt-3 border-t border-[#F2EFE9]/10 pt-3 text-[11px] text-[#8C877E]">
                    {t.availability}
                  </div>
                </div>
              </div>
              <div className="flex gap-2 border-t border-[#F2EFE9]/10 px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => openEdit(t)}
                  className="border border-[#F2EFE9]/25 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t)}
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
                {editingId ? "EDIT TRAINER" : "ADD TRAINER"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4 text-[#8C877E]" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                required
                placeholder="Full Name *"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              />
              <input
                required
                placeholder="Role *"
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              />
              <input
                required
                placeholder="Specialization *"
                value={form.specialization}
                onChange={(e) => setForm((p) => ({ ...p, specialization: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              />
              <input
                placeholder="Experience"
                value={form.experience}
                onChange={(e) => setForm((p) => ({ ...p, experience: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              />
              <input
                placeholder="Credentials"
                value={form.credentials}
                onChange={(e) => setForm((p) => ({ ...p, credentials: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              />
              <label className="flex cursor-pointer items-center gap-2 border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#CFCAC0]">
                <Upload className="h-3.5 w-3.5 text-[#C85A32]" />
                <span className="truncate">Upload Portrait</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                />
              </label>
              <input
                placeholder="Floor Availability"
                value={form.availability}
                onChange={(e) => setForm((p) => ({ ...p, availability: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9] sm:col-span-2"
              />
              <textarea
                rows={3}
                placeholder="Biography"
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9] sm:col-span-2"
              />
              <textarea
                rows={3}
                placeholder="Focus Areas (one per line)"
                value={form.focusText}
                onChange={(e) => setForm((p) => ({ ...p, focusText: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9] sm:col-span-2"
              />
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3 py-2 text-xs text-[#F2EFE9]"
              >
                <option value="active">Active on Public Site</option>
                <option value="inactive">Inactive</option>
              </select>
              <div className="flex justify-end gap-3">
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
                  Save Trainer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
