import { useState, useEffect, useCallback } from "react";
import API from "@/lib/api";
import { getCategoryConfig } from "@/lib/categories";
import { ChevronLeft, ChevronRight, Trash2, Filter } from "lucide-react";
import { toast } from "sonner";

function formatAED(amount) {
  return `AED ${Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function TransactionsPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [swipedId, setSwipedId] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await API.get("/transactions", { params: { month, year } });
      setItems(data);
    } catch {}
    setLoading(false);
  }, [month, year]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  };

  const handleDelete = async (id) => {
    try {
      await API.delete(`/transactions/${id}`);
      setItems(prev => prev.filter(t => t.id !== id));
      setSwipedId(null);
      toast.success("Transaction deleted");
    } catch {
      toast.error("Failed to delete");
    }
  };

  // Group by date
  const grouped = items.reduce((acc, txn) => {
    const d = txn.date;
    if (!acc[d]) acc[d] = [];
    acc[d].push(txn);
    return acc;
  }, {});
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  const monthTotal = items.reduce((sum, t) => sum + (t.type === "expense" ? -t.amount : t.amount), 0);

  return (
    <div className="px-4 pt-6 pb-4" data-testid="transactions-page">
      <h1 className="font-outfit text-xl font-semibold text-[#18221B] tracking-tight mb-4">Transactions</h1>

      {/* Month Selector */}
      <div className="flex items-center justify-between bg-white border border-black/5 rounded-2xl px-4 py-3 mb-4" data-testid="month-selector">
        <button onClick={prevMonth} data-testid="prev-month-btn" className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F0EDE8] active:scale-95 transition-all">
          <ChevronLeft size={18} className="text-[#18221B]" />
        </button>
        <div className="text-center">
          <p className="font-outfit text-base font-semibold text-[#18221B]">{MONTHS[month - 1]} {year}</p>
          <p className={`font-outfit text-xs font-medium ${monthTotal >= 0 ? "text-[#3D5A47]" : "text-[#B6463A]"}`}>
            {monthTotal >= 0 ? "+" : ""}{formatAED(monthTotal)}
          </p>
        </div>
        <button onClick={nextMonth} data-testid="next-month-btn" className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F0EDE8] active:scale-95 transition-all">
          <ChevronRight size={18} className="text-[#18221B]" />
        </button>
      </div>

      {/* Transaction List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-16 bg-white rounded-xl animate-pulse" />)}
        </div>
      ) : sortedDates.length === 0 ? (
        <div className="text-center py-16" data-testid="no-transactions">
          <Filter size={32} className="mx-auto text-[#B8C0BA] mb-3" />
          <p className="text-sm text-[#68766C]">No transactions this month</p>
        </div>
      ) : (
        <div className="space-y-5">
          {sortedDates.map(date => {
            const dayTxns = grouped[date];
            const dateObj = new Date(date + "T00:00:00");
            const label = dateObj.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" });
            const dayTotal = dayTxns.reduce((s, t) => s + (t.type === "expense" ? -t.amount : t.amount), 0);
            return (
              <div key={date}>
                <div className="flex justify-between items-center mb-2 px-1">
                  <span className="text-xs font-semibold text-[#68766C] uppercase tracking-wider">{label}</span>
                  <span className={`font-outfit text-xs font-medium ${dayTotal >= 0 ? "text-[#3D5A47]" : "text-[#B6463A]"}`}>
                    {dayTotal >= 0 ? "+" : ""}{formatAED(dayTotal)}
                  </span>
                </div>
                <div className="bg-white border border-black/5 rounded-2xl overflow-hidden">
                  {dayTxns.map(txn => {
                    const config = getCategoryConfig(txn.category);
                    const Icon = config.icon;
                    const isExpense = txn.type === "expense";
                    return (
                      <div key={txn.id} className="relative overflow-hidden" data-testid={`transaction-item-${txn.id}`}>
                        {/* Delete bg */}
                        {swipedId === txn.id && (
                          <button
                            data-testid={`delete-txn-${txn.id}`}
                            onClick={() => handleDelete(txn.id)}
                            className="absolute right-0 top-0 bottom-0 w-20 bg-[#B6463A] flex items-center justify-center z-10"
                          >
                            <Trash2 size={18} className="text-white" />
                          </button>
                        )}
                        <div
                          className="flex items-center justify-between py-3 px-4 border-b border-black/5 last:border-0 bg-white relative z-20"
                          onClick={() => setSwipedId(swipedId === txn.id ? null : txn.id)}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: config.bg }}>
                              <Icon size={16} style={{ color: config.color }} />
                            </div>
                            <div>
                              <p className="text-sm font-medium text-[#18221B]">{txn.category}</p>
                              {txn.note && <p className="text-xs text-[#68766C] truncate max-w-[160px]">{txn.note}</p>}
                            </div>
                          </div>
                          <span className={`font-outfit text-sm font-semibold ${isExpense ? "text-[#B6463A]" : "text-[#3D5A47]"}`}>
                            {isExpense ? "-" : "+"}{formatAED(txn.amount)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
