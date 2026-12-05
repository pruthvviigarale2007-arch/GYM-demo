import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Lock } from "lucide-react";
import { apiFetch } from "../../lib/api";

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "forgot" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => {
        if (res.ok) navigate("/admin", { replace: true });
      })
      .catch(() => {});
  }, [navigate]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setNotice(res.message);
      setMode("reset");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to issue reset token");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      setNotice(res.message);
      setMode("login");
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-shell flex min-h-screen flex-col justify-between bg-[#0B0B0A] px-6 py-10 text-[#F2EFE9]">
      <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between">
        <Link to="/" className="flex items-baseline gap-2.5">
          <span className="font-display text-3xl tracking-[0.14em]">KADRE</span>
          <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#C85A32]">
            Administration
          </span>
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#8C877E] hover:text-[#F2EFE9]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Public Website
        </Link>
      </div>

      <div className="mx-auto w-full max-w-md border border-[#F2EFE9]/14 bg-[#131311] p-8 md:p-10">
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C85A32]">
          <Lock className="h-3.5 w-3.5" />
          <span>Authorized Access Only</span>
        </div>

        <h1 className="mt-4 font-display text-3xl font-semibold leading-none tracking-tight">
          {mode === "login" && "Admin Sign In"}
          {mode === "forgot" && "Recover Password"}
          {mode === "reset" && "Set New Password"}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[#8C877E]">
          {mode === "login" &&
            "Sign in with your administrator, manager, or front-desk staff credentials."}
          {mode === "forgot" &&
            "Enter your administrator email to generate a time-limited reset token."}
          {mode === "reset" &&
            "Enter the reset token from the server log and choose a new password."}
        </p>

        {error && (
          <div className="mt-5 border border-[#C85A32] bg-[#0B0B0A] px-4 py-3 text-xs text-[#F2EFE9]">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-5 border border-[#F2EFE9]/25 bg-[#0B0B0A] px-4 py-3 text-xs text-[#CFCAC0]">
            {notice}
          </div>
        )}

        {mode === "login" && (
          <form onSubmit={handleLogin} className="mt-7 space-y-5">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                Administrator Email
              </label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@kadrefitness.com"
                className="mt-2 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3.5 py-3 text-sm text-[#F2EFE9] placeholder-[#5A564F] focus:border-[#C85A32] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="mt-2 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3.5 py-3 text-sm text-[#F2EFE9] placeholder-[#5A564F] focus:border-[#C85A32] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#C85A32] py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#0B0B0A] transition-colors hover:bg-[#F2EFE9] disabled:opacity-50"
            >
              {submitting ? "Verifying..." : "Sign In to Admin"}
            </button>

            <div className="flex items-center justify-between pt-2 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setNotice("");
                  setMode("forgot");
                }}
                className="text-[#8C877E] hover:text-[#F2EFE9]"
              >
                Forgot password?
              </button>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setNotice("");
                  setMode("reset");
                }}
                className="text-[#8C877E] hover:text-[#F2EFE9]"
              >
                Have a reset token?
              </button>
            </div>
          </form>
        )}

        {mode === "forgot" && (
          <form onSubmit={handleForgot} className="mt-7 space-y-5">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                Administrator Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@kadrefitness.com"
                className="mt-2 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3.5 py-3 text-sm text-[#F2EFE9] placeholder-[#5A564F] focus:border-[#C85A32] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#F2EFE9] py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#0B0B0A] transition-colors hover:bg-[#C85A32]"
            >
              {submitting ? "Generating..." : "Request Reset Token"}
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className="block w-full text-center text-[11px] text-[#8C877E] hover:text-[#F2EFE9]"
            >
              Back to Sign In
            </button>
          </form>
        )}

        {mode === "reset" && (
          <form onSubmit={handleReset} className="mt-7 space-y-5">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                Reset Token
              </label>
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste reset token"
                className="mt-2 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3.5 py-3 text-sm text-[#F2EFE9] placeholder-[#5A564F] focus:border-[#C85A32] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8C877E]">
                New Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-2 w-full border border-[#F2EFE9]/20 bg-[#0B0B0A] px-3.5 py-3 text-sm text-[#F2EFE9] focus:border-[#C85A32] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#C85A32] py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#0B0B0A] transition-colors hover:bg-[#F2EFE9]"
            >
              Update Password
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className="block w-full text-center text-[11px] text-[#8C877E] hover:text-[#F2EFE9]"
            >
              Back to Sign In
            </button>
          </form>
        )}
      </div>

      <div className="mx-auto w-full max-w-[1200px] text-center text-[10px] uppercase tracking-[0.2em] text-[#5A564F]">
        KADRE Athletic Club · Role-Based Operations Console
      </div>
    </div>
  );
}
