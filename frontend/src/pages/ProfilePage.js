import { useAuth } from "@/contexts/AuthContext";
import { LogOut, User, Mail, Shield } from "lucide-react";

export default function ProfilePage() {
  const { user, logout } = useAuth();

  return (
    <div className="px-4 pt-6 pb-4" data-testid="profile-page">
      <h1 className="font-outfit text-xl font-semibold text-[#18221B] tracking-tight mb-6">Profile</h1>

      <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-4 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EDF2EE] flex items-center justify-center">
            <User size={24} className="text-[#3D5A47]" />
          </div>
          <div>
            <p className="font-outfit text-lg font-semibold text-[#18221B]">{user?.name || "User"}</p>
            <p className="text-sm text-[#68766C]">{user?.role || "user"}</p>
          </div>
        </div>

        <div className="border-t border-black/5 pt-4 space-y-3">
          <div className="flex items-center gap-3">
            <Mail size={16} className="text-[#68766C]" />
            <span className="text-sm text-[#18221B]">{user?.email || ""}</span>
          </div>
          <div className="flex items-center gap-3">
            <Shield size={16} className="text-[#68766C]" />
            <span className="text-sm text-[#18221B] capitalize">{user?.role || "user"}</span>
          </div>
        </div>
      </div>

      <button
        data-testid="logout-btn"
        onClick={logout}
        className="w-full bg-[#F9ECEB] text-[#B6463A] rounded-full py-3 font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
      >
        <LogOut size={16} /> Sign Out
      </button>
    </div>
  );
}
