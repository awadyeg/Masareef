import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Wallet, Eye, EyeOff } from "lucide-react";

export default function LoginPage() {
  const { user, loading, login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPw, setShowPw] = useState(false);

  if (loading) return null;
  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const result = isLogin
      ? await login(email, password)
      : await register(email, password, name);
    if (!result.success) setError(result.error);
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] flex flex-col items-center justify-center px-6" data-testid="login-page">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-10 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-[#18221B] flex items-center justify-center mb-4">
            <Wallet className="w-8 h-8 text-white" />
          </div>
          <h1 className="font-outfit text-3xl font-semibold text-[#18221B] tracking-tight">Masareef</h1>
          <p className="text-sm text-[#68766C] mt-1 font-manrope">Track your money, simply.</p>
        </div>

        {/* Tabs */}
        <div className="flex bg-[#EDF2EE] rounded-full p-1 mb-6" data-testid="auth-tabs">
          <button
            data-testid="login-tab"
            onClick={() => { setIsLogin(true); setError(""); }}
            className={`flex-1 py-2.5 text-sm font-medium rounded-full transition-all ${isLogin ? "bg-white text-[#18221B] shadow-sm" : "text-[#68766C]"}`}
          >Sign In</button>
          <button
            data-testid="register-tab"
            onClick={() => { setIsLogin(false); setError(""); }}
            className={`flex-1 py-2.5 text-sm font-medium rounded-full transition-all ${!isLogin ? "bg-white text-[#18221B] shadow-sm" : "text-[#68766C]"}`}
          >Sign Up</button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 animate-fade-in">
          {!isLogin && (
            <div>
              <label className="block text-xs font-medium text-[#68766C] mb-1.5 uppercase tracking-wider">Name</label>
              <input
                data-testid="name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full px-4 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] placeholder:text-[#B8C0BA] focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47] transition-all text-sm"
                required
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[#68766C] mb-1.5 uppercase tracking-wider">Email</label>
            <input
              data-testid="email-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="w-full px-4 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] placeholder:text-[#B8C0BA] focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47] transition-all text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#68766C] mb-1.5 uppercase tracking-wider">Password</label>
            <div className="relative">
              <input
                data-testid="password-input"
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-4 py-3 pr-12 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] placeholder:text-[#B8C0BA] focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47] transition-all text-sm"
                required
                minLength={6}
              />
              <button
                type="button"
                data-testid="toggle-password"
                onClick={() => setShowPw(!showPw)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#68766C] hover:text-[#18221B] transition-colors"
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <div data-testid="auth-error" className="bg-[#F9ECEB] text-[#B6463A] text-sm px-4 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          <button
            data-testid="auth-submit-btn"
            type="submit"
            disabled={submitting}
            className="w-full bg-[#18221B] text-white rounded-full py-3.5 font-medium text-sm active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm"
          >
            {submitting ? "Please wait..." : isLogin ? "Sign In" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
