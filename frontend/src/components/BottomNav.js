import { useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, Receipt, HandCoins, User, Plus } from "lucide-react";

const navItems = [
  { path: "/", icon: LayoutDashboard, label: "Home" },
  { path: "/transactions", icon: Receipt, label: "History" },
  { path: "__fab__", icon: Plus, label: "Add" },
  { path: "/loans", icon: HandCoins, label: "Loans" },
  { path: "/profile", icon: User, label: "Profile" },
];

export default function BottomNav({ onQuickAdd }) {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-[60] bg-white/80 backdrop-blur-xl border-t border-black/5"
      data-testid="bottom-nav"
    >
      <div className="max-w-md mx-auto flex items-center justify-around h-16 pb-safe relative">
        {navItems.map((item) => {
          if (item.path === "__fab__") {
            return (
              <button
                key="fab"
                data-testid="quick-add-button"
                onClick={onQuickAdd}
                className="absolute -top-5 left-1/2 -translate-x-1/2 w-14 h-14 rounded-full bg-[#18221B] flex items-center justify-center shadow-lg active:scale-90 transition-all z-10"
              >
                <Plus size={24} className="text-white" />
              </button>
            );
          }
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              data-testid={`nav-${item.label.toLowerCase()}`}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 transition-all ${isActive ? "text-[#3D5A47]" : "text-[#68766C]"}`}
            >
              <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} />
              <span className={`text-[10px] font-medium ${isActive ? "text-[#3D5A47]" : "text-[#68766C]"}`}>{item.label}</span>
              {isActive && <div className="w-1 h-1 rounded-full bg-[#3D5A47] mt-0.5" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
