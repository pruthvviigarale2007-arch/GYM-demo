import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  CalendarCheck,
  CreditCard,
  Dumbbell,
  ExternalLink,
  LogOut,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { apiFetch } from "../../lib/api";

export type AdminRole = "super_admin" | "gym_manager" | "staff";

export interface AdminUser {
  id: number;
  email: string;
  name: string;
  role: AdminRole;
}

const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  gym_manager: "Gym Manager",
  staff: "Staff",
};

export function AdminLayout() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ admin: AdminUser }>("/api/auth/me")
      .then((res) => setAdmin(res.admin))
      .catch(() => navigate("/admin/login", { replace: true }))
      .finally(() => setLoading(false));
  }, [navigate]);

  const handleLogout = async () => {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    navigate("/admin/login", { replace: true });
  };

  if (loading || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0A] text-xs uppercase tracking-[0.22em] text-[#8C877E]">
        Verifying Administrator Session...
      </div>
    );
  }

  const canManageCatalog = admin.role === "super_admin" || admin.role === "gym_manager";

  const navItems = [
    { to: "/admin", label: "Dashboard", icon: Activity, end: true, show: true },
    { to: "/admin/attendance", label: "Attendance", icon: CalendarCheck, end: false, show: true },
    { to: "/admin/members", label: "Members", icon: Users, end: false, show: true },
    { to: "/admin/plans", label: "Membership Plans", icon: CreditCard, end: false, show: canManageCatalog },
    { to: "/admin/programs", label: "Programs", icon: Dumbbell, end: false, show: canManageCatalog },
    { to: "/admin/trainers", label: "Trainers", icon: UserCheck, end: false, show: canManageCatalog },
    { to: "/admin/access", label: "Inquiries & Access", icon: ShieldCheck, end: false, show: canManageCatalog },
  ].filter((item) => item.show);

  return (
    <div className="admin-shell min-h-screen bg-[#0B0B0A] text-[#F2EFE9]">
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Compact Admin Sidebar */}
        <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#F2EFE9]/12 bg-[#111110] lg:w-[240px] lg:border-b-0 lg:border-r">
          <div>
            <div className="flex h-16 items-center justify-between border-b border-[#F2EFE9]/12 px-5">
              <Link to="/admin" className="flex items-baseline gap-2.5">
                <span className="font-display text-2xl tracking-[0.14em] text-[#F2EFE9]">
                  KADRE
                </span>
                <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#C85A32]">
                  Admin
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="text-[10px] uppercase tracking-[0.16em] text-[#8C877E] hover:text-[#F2EFE9] lg:hidden"
              >
                Logout
              </button>
            </div>

            <div className="border-b border-[#F2EFE9]/10 px-5 py-4">
              <div className="text-xs font-medium text-[#F2EFE9]">
                {admin.name}
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.16em]">
                <span className="truncate text-[#8C877E]">{admin.email}</span>
              </div>
              <div className="mt-2 inline-block border border-[#C85A32]/50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#C85A32]">
                {ROLE_LABELS[admin.role]}
              </div>
            </div>

            <nav
              className="grid grid-cols-2 gap-1 px-3 py-3 sm:grid-cols-3 lg:flex lg:flex-col lg:gap-0 lg:space-y-1"
              aria-label="Admin modules"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium transition-colors ${
                        isActive
                          ? "border-l-2 border-[#C85A32] bg-[#1C1B19] text-[#F2EFE9]"
                          : "text-[#8C877E] hover:text-[#F2EFE9]"
                      }`
                    }
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#C85A32]" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="hidden space-y-3 border-t border-[#F2EFE9]/12 p-5 lg:block">
            <Link
              to="/"
              className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-[#8C877E] transition-colors hover:text-[#F2EFE9]"
            >
              <span>Public Site</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-between border border-[#F2EFE9]/20 px-3 py-2 text-[11px] uppercase tracking-[0.16em] text-[#D8D3C8] transition-colors hover:border-[#C85A32] hover:text-[#C85A32]"
            >
              <span>Logout</span>
              <LogOut className="h-3 w-3" />
            </button>
          </div>
        </aside>

        {/* Main Admin Workspace */}
        <main className="flex-1 overflow-x-hidden bg-[#0B0B0A]">
          <Outlet context={{ admin }} />
        </main>
      </div>
    </div>
  );
}
