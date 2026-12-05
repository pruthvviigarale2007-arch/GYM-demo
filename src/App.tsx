import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Footer } from "./components/Footer";
import { Navbar } from "./components/Navbar";
import { DashboardPage } from "./pages/DashboardPage";
import { HomePage } from "./pages/HomePage";
import { MembershipPage } from "./pages/MembershipPage";
import { ProgramsPage } from "./pages/ProgramsPage";
import { TrainersPage } from "./pages/TrainersPage";
import { AdminAccessView } from "./pages/admin/AdminAccessView";
import { AdminAttendanceView } from "./pages/admin/AdminAttendanceView";
import { AdminDashboardView } from "./pages/admin/AdminDashboardView";
import { AdminLayout } from "./pages/admin/AdminLayout";
import { AdminLoginPage } from "./pages/admin/AdminLoginPage";
import { AdminMembersView } from "./pages/admin/AdminMembersView";
import { AdminPlansView } from "./pages/admin/AdminPlansView";
import { AdminProgramsView } from "./pages/admin/AdminProgramsView";
import { AdminTrainersView } from "./pages/admin/AdminTrainersView";

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.replace("#", ""));
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname, hash]);

  return null;
}

function LayoutShell() {
  const { pathname } = useLocation();
  const isPortalOrAdmin =
    pathname.startsWith("/dashboard") || pathname.startsWith("/admin");

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0B0A] text-[#F2EFE9]">
      <ScrollToTop />
      {!isPortalOrAdmin && <Navbar />}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/programs" element={<ProgramsPage />} />
          <Route path="/trainers" element={<TrainersPage />} />
          <Route path="/membership" element={<MembershipPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />

          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardView />} />
            <Route path="members" element={<AdminMembersView />} />
            <Route path="members/:id" element={<AdminMembersView />} />
            <Route path="plans" element={<AdminPlansView />} />
            <Route path="programs" element={<AdminProgramsView />} />
            <Route path="attendance" element={<AdminAttendanceView />} />
            <Route path="trainers" element={<AdminTrainersView />} />
            <Route path="access" element={<AdminAccessView />} />
          </Route>
        </Routes>
      </main>
      {!isPortalOrAdmin && <Footer />}
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <LayoutShell />
    </BrowserRouter>
  );
}

export default App;
