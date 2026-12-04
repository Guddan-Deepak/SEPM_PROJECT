import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import api from "../utils/axios";
import { useAuth } from "../utils/authContext";

const EyeIcon = ({ open }) =>
  open ? (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
    </svg>
  ) : (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  );

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: "", color: "transparent" };
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return { score: 1, label: "Weak", color: "#ef4444" };
  if (score === 2) return { score: 2, label: "Fair", color: "#f59e0b" };
  if (score === 3) return { score: 3, label: "Good", color: "#3b82f6" };
  return { score: 4, label: "Strong", color: "#22c55e" };
}

export default function Auth() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({
    identifier: "",
    password: "",
    confirmPassword: "",
    fullname: "",
    username: "",
    email: "",
  });
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/private-group", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    const paramMode = searchParams.get("mode");
    if (paramMode === "register" || paramMode === "login") {
      setMode(paramMode);
    }
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);

  const set = (k) => (e) => {
    let val = e.target.value;
    if (k === "username") val = val.replace(/\s+/g, "").toLowerCase();
    setForm((prev) => ({ ...prev, [k]: val }));
    if (error) setError(null);
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Profile photo must be an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Profile photo must be smaller than 5 MB.");
      return;
    }
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setProfilePhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
    setError(null);
  };

  const clearPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setProfilePhoto(null);
    setPhotoPreview(null);
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setSearchParams({ mode: nextMode }, { replace: true });
  };

  const validateRegister = () => {
    if (!form.fullname.trim() || form.fullname.trim().length < 2) {
      return "Please enter your full name (at least 2 characters).";
    }
    if (!/^[a-z0-9_.-]{3,30}$/.test(form.username)) {
      return "Username must be 3–30 characters using lowercase letters, numbers, '.', '_' or '-'.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return "Please enter a valid email address.";
    }
    if (form.password.length < 6) {
      return "Password must be at least 6 characters long.";
    }
    if (form.password !== form.confirmPassword) {
      return "Passwords do not match.";
    }
    return null;
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);

    if (mode === "register") {
      const validationError = validateRegister();
      if (validationError) {
        setError(validationError);
        return;
      }
    } else if (!form.identifier.trim() || !form.password) {
      setError("Please enter your email/username and password.");
      return;
    }

    setBusy(true);
    try {
      let res;
      if (mode === "register") {
        const fd = new FormData();
        fd.append("fullname", form.fullname.trim());
        fd.append("username", form.username.trim().toLowerCase());
        fd.append("email", form.email.trim().toLowerCase());
        fd.append("password", form.password);
        if (profilePhoto) fd.append("profilePhoto", profilePhoto);
        res = await api.post("/user/register", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        res = await api.post("/user/login", {
          identifier: form.identifier.trim(),
          password: form.password,
        });
      }
      login(res.data.data);
      navigate("/private-group");
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen mesh-bg flex items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Background orbs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute w-[480px] h-[480px] rounded-full opacity-[0.07]"
          style={{
            background: "radial-gradient(circle, var(--accent) 0%, transparent 70%)",
            top: "-12%",
            right: "6%",
          }}
        />
        <div
          className="absolute w-[360px] h-[360px] rounded-full opacity-[0.05]"
          style={{
            background: "radial-gradient(circle, var(--accent-pink) 0%, transparent 70%)",
            bottom: "0%",
            left: "2%",
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 gap-6 items-stretch animate-fade-in-up">
        {/* Left Showcase Panel */}
        <div className="hidden lg:flex lg:col-span-2 glass-card-static p-8 flex-col justify-between">
          <div>
            <Link to="/" className="inline-block no-underline mb-8">
              <span className="text-3xl font-black gradient-text">FrameIT</span>
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                Private Circles & Memory Vault
              </p>
            </Link>

            <h2 className="text-2xl font-bold text-white leading-snug mb-3">
              Keep every memory in the circle it belongs.
            </h2>
            <p className="text-sm leading-relaxed mb-8" style={{ color: "var(--text-secondary)" }}>
              Invite-only spaces where stories, photos, videos, and audio stay organized by when they actually happened.
            </p>

            <div className="space-y-4">
              {[
                { icon: "🔒", title: "Private by Default", desc: "Only invited circle members can view or contribute." },
                { icon: "📅", title: "True Memory Timeline", desc: "File memories by the day they happened and export to PDF." },
                { icon: "🔔", title: "Instant Updates", desc: "Get notified when friends share new stories or invite you." },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 p-3 rounded-xl"
                  style={{ background: "var(--surface-glass)", border: "1px solid var(--border-subtle)" }}
                >
                  <span className="text-lg">{item.icon}</span>
                  <div>
                    <p className="text-xs font-bold text-white">{item.title}</p>
                    <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-6 border-t text-xs" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
            SEPM Project · FrameIT Private Circles
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-3 glass-card-static p-7 sm:p-8">
          {/* Mobile Brand */}
          <div className="lg:hidden text-center mb-6">
            <Link to="/" className="no-underline">
              <h1 className="text-3xl font-black gradient-text inline-block">FrameIT</h1>
            </Link>
          </div>

          {/* Mode Tabs */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl mb-6"
            style={{ background: "var(--surface-glass)", border: "1px solid var(--border-subtle)" }}
          >
            {[
              { id: "login", label: "Sign In" },
              { id: "register", label: "Create Account" },
            ].map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchMode(tab.id)}
                  className="py-2.5 text-sm font-semibold rounded-lg transition-all cursor-pointer border-0"
                  style={{
                    background: active ? "linear-gradient(135deg, var(--accent), #7c3aed)" : "transparent",
                    color: active ? "#ffffff" : "var(--text-secondary)",
                    boxShadow: active ? "0 4px 14px var(--accent-glow)" : "none",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <h2 className="text-2xl font-bold text-white mb-1">
            {mode === "login" ? "Welcome back" : "Join FrameIT"}
          </h2>
          <p className="text-sm mb-6" style={{ color: "var(--text-secondary)" }}>
            {mode === "login"
              ? "Sign in with your email or username to access your circles."
              : "Set up your profile and start preserving memories together."}
          </p>

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <>
                {/* Optional Profile Photo Picker */}
                <div
                  className="flex items-center gap-4 p-3.5 rounded-xl"
                  style={{ background: "var(--surface-glass)", border: "1px solid var(--border-subtle)" }}
                >
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Profile preview"
                      className="w-14 h-14 rounded-full object-cover flex-shrink-0"
                      style={{ border: "2px solid var(--accent)" }}
                    />
                  ) : (
                    <div
                      className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold flex-shrink-0"
                      style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-pink))", color: "#fff" }}
                    >
                      {form.fullname?.trim()?.charAt(0)?.toUpperCase() || "?"}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-white">Profile Photo (optional)</p>
                    <p className="text-xs truncate mb-1.5" style={{ color: "var(--text-muted)" }}>
                      {profilePhoto ? profilePhoto.name : "PNG, JPG up to 5 MB"}
                    </p>
                    <div className="flex items-center gap-2">
                      <label
                        className="text-xs font-semibold px-3 py-1 rounded-lg cursor-pointer"
                        style={{ background: "rgba(139,92,246,0.18)", color: "var(--accent-light)" }}
                      >
                        {profilePhoto ? "Change" : "Upload Photo"}
                        <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
                      </label>
                      {profilePhoto && (
                        <button
                          type="button"
                          onClick={clearPhoto}
                          className="text-xs bg-transparent border-0 cursor-pointer"
                          style={{ color: "#fca5a5" }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                      Full Name
                    </label>
                    <input
                      className="input-field"
                      placeholder="Aarav Sharma"
                      value={form.fullname}
                      onChange={set("fullname")}
                      autoComplete="name"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                      Username
                    </label>
                    <input
                      className="input-field"
                      placeholder="aarav_sharma"
                      value={form.username}
                      onChange={set("username")}
                      autoComplete="username"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                    Email Address
                  </label>
                  <input
                    className="input-field"
                    type="email"
                    placeholder="aarav@example.com"
                    value={form.email}
                    onChange={set("email")}
                    autoComplete="email"
                    required
                  />
                </div>
              </>
            )}

            {mode === "login" && (
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                  Email or Username
                </label>
                <input
                  className="input-field"
                  placeholder="you@example.com or username"
                  value={form.identifier}
                  onChange={set("identifier")}
                  autoComplete="username"
                  required
                />
              </div>
            )}

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Password
                </label>
                {mode === "register" && form.password && (
                  <span className="text-xs font-semibold" style={{ color: strength.color }}>
                    {strength.label}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  className="input-field"
                  style={{ paddingRight: 42 }}
                  type={showPassword ? "text" : "password"}
                  placeholder={mode === "register" ? "Minimum 6 characters" : "••••••••"}
                  value={form.password}
                  onChange={set("password")}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer p-1"
                  style={{ color: "var(--text-muted)" }}
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
              {mode === "register" && form.password && (
                <div className="grid grid-cols-4 gap-1.5 mt-2">
                  {[1, 2, 3, 4].map((bar) => (
                    <div
                      key={bar}
                      className="h-1 rounded-full transition-all"
                      style={{
                        background: bar <= strength.score ? strength.color : "rgba(255,255,255,0.08)",
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            {mode === "register" && (
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    className="input-field"
                    style={{ paddingRight: 42 }}
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Re-enter password"
                    value={form.confirmPassword}
                    onChange={set("confirmPassword")}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer p-1"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <EyeIcon open={showConfirmPassword} />
                  </button>
                </div>
                {form.confirmPassword && form.password !== form.confirmPassword && (
                  <p className="text-xs mt-1" style={{ color: "#fca5a5" }}>
                    Passwords do not match
                  </p>
                )}
              </div>
            )}

            {error && (
              <div
                className="p-3 rounded-xl text-sm font-medium flex items-center gap-2 animate-fade-in"
                style={{
                  background: "rgba(239,68,68,0.1)",
                  border: "1px solid rgba(239,68,68,0.25)",
                  color: "#fca5a5",
                }}
              >
                <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{error}</span>
              </div>
            )}

            <button
              disabled={busy}
              className="btn-primary w-full py-3.5 text-base rounded-xl flex items-center justify-center gap-2 mt-2"
            >
              {busy ? (
                <>
                  <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  {mode === "login" ? "Signing in..." : "Creating account..."}
                </>
              ) : mode === "login" ? (
                "Sign In"
              ) : (
                "Create Account"
              )}
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link
              to="/"
              className="text-xs inline-flex items-center gap-1 transition-colors no-underline"
              style={{ color: "var(--text-muted)" }}
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
