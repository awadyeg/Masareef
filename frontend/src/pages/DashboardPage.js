import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getCategoryConfig } from "@/lib/categories";
import API from "@/lib/api";
import { TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight } from "lucide-react";

function formatAED(amount) {
  return `AED ${Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get("/dashboard/summary").then(r => { setData(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="px-4 pt-6 pb-4 space-y-4" data-testid="dashboard-loading">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-24 bg-white rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  const firstName = user?.name?.split(" ")[0] || "there";

  return (
    <div className="px-4 pt-6 pb-4 space-y-5" data-testid="dashboard-page">
      {/* Greeting */}
      <div className="animate-fade-in">
        <p className="text-sm text-[#68766C] font-manrope">Welcome back,</p>
        <h1 className="font-outfit text-2xl font-semibold text-[#18221B] tracking-tight">{firstName}</h1>
      </div>

      {/* Balance Card */}
      <div className="bg-[#18221B] rounded-2xl p-5 text-white animate-fade-in stagger-1" data-testid="balance-card">
        <p className="text-xs uppercase tracking-widest text-white/60 mb-1">Net Balance</p>
        <p className="font-outfit text-3xl font-semibold tracking-tight">
          {data ? formatAED(data.balance) : "AED 0.00"}
        </p>
        <div className="flex gap-6 mt-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-emerald-400" />
            </div>
            <div>
              <p className="text-[10px] text-white/50 uppercase">Income</p>
              <p className="font-outfit text-sm font-medium">{data ? formatAED(data.total_income) : "0"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center">
              <ArrowDownRight size={14} className="text-red-400" />
            </div>
            <div>
              <p className="text-[10px] text-white/50 uppercase">Expenses</p>
              <p className="font-outfit text-sm font-medium">{data ? formatAED(data.total_expenses) : "0"}</p>
            </div>
          </div>
        </div>
      </div>

      {/* This Month Summary */}
      <div className="grid grid-cols-2 gap-3 animate-fade-in stagger-2">
        <div className="bg-[#EDF2EE] rounded-2xl p-4" data-testid="month-income-card">
          <div className="flex items-center gap-1.5 mb-2">
            <TrendingUp size={14} className="text-[#3D5A47]" />
            <span className="text-xs text-[#68766C] font-medium">This Month</span>
          </div>
          <p className="font-outfit text-lg font-semibold text-[#3D5A47]">
            {data ? formatAED(data.month_income) : "0"}
          </p>
          <p className="text-[10px] text-[#68766C] uppercase tracking-wider mt-0.5">Income</p>
        </div>
        <div className="bg-[#F9ECEB] rounded-2xl p-4" data-testid="month-expense-card">
          <div className="flex items-center gap-1.5 mb-2">
            <TrendingDown size={14} className="text-[#B6463A]" />
            <span className="text-xs text-[#68766C] font-medium">This Month</span>
          </div>
          <p className="font-outfit text-lg font-semibold text-[#B6463A]">
            {data ? formatAED(data.month_expenses) : "0"}
          </p>
          <p className="text-[10px] text-[#68766C] uppercase tracking-wider mt-0.5">Spent</p>
        </div>
      </div>

      {/* Loans Summary */}
      {data && (data.loans_owed_to_me > 0 || data.loans_i_owe > 0) && (
        <div className="bg-white border border-black/5 rounded-2xl p-4 animate-fade-in stagger-3" data-testid="loans-summary">
          <h3 className="font-outfit text-sm font-medium text-[#18221B] mb-3">Active Loans</h3>
          <div className="flex justify-between">
            <div>
              <p className="text-[10px] text-[#68766C] uppercase tracking-wider">Owed to you</p>
              <p className="font-outfit text-base font-semibold text-[#3D5A47]">{formatAED(data.loans_owed_to_me)}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-[#68766C] uppercase tracking-wider">You owe</p>
              <p className="font-outfit text-base font-semibold text-[#B6463A]">{formatAED(data.loans_i_owe)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Category Breakdown */}
      {data?.category_breakdown?.length > 0 && (
        <div className="bg-white border border-black/5 rounded-2xl p-4 animate-fade-in stagger-4" data-testid="category-breakdown">
          <h3 className="font-outfit text-sm font-medium text-[#18221B] mb-3">Top Spending</h3>
          <div className="space-y-3">
            {data.category_breakdown.slice(0, 5).map((cat) => {
              const config = getCategoryConfig(cat.category);
              const Icon = config.icon;
              const pct = data.month_expenses > 0 ? (cat.amount / data.month_expenses * 100) : 0;
              return (
                <div key={cat.category} className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: config.bg }}>
                    <Icon size={16} style={{ color: config.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-1">
                      <span className="text-sm font-medium text-[#18221B] truncate">{cat.category}</span>
                      <span className="font-outfit text-sm font-semibold text-[#18221B] ml-2">{formatAED(cat.amount)}</span>
                    </div>
                    <div className="h-1.5 bg-[#F0EDE8] rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: config.color }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Transactions */}
      {data?.recent_transactions?.length > 0 && (
        <div className="bg-white border border-black/5 rounded-2xl p-4 animate-fade-in stagger-5" data-testid="recent-transactions">
          <h3 className="font-outfit text-sm font-medium text-[#18221B] mb-3">Recent</h3>
          <div className="space-y-0">
            {data.recent_transactions.map((txn) => {
              const config = getCategoryConfig(txn.category);
              const Icon = config.icon;
              const isExpense = txn.type === "expense";
              return (
                <div key={txn.id} className="flex items-center justify-between py-2.5 border-b border-black/5 last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: config.bg }}>
                      <Icon size={16} style={{ color: config.color }} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#18221B]">{txn.category}</p>
                      {txn.note && <p className="text-xs text-[#68766C] truncate max-w-[140px]">{txn.note}</p>}
                    </div>
                  </div>
                  <span className={`font-outfit text-sm font-semibold ${isExpense ? "text-[#B6463A]" : "text-[#3D5A47]"}`}>
                    {isExpense ? "-" : "+"}{formatAED(txn.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty state */}
      {data && data.recent_transactions?.length === 0 && (
        <div className="text-center py-12 animate-fade-in" data-testid="empty-dashboard">
          <p className="text-[#68766C] text-sm">No transactions yet.</p>
          <p className="text-[#68766C] text-xs mt-1">Tap + to add your first one!</p>
        </div>
      )}
    </div>
  );
}
