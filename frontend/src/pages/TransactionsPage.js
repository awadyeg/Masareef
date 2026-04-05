import { useState, useEffect, useCallback, useMemo } from "react";
import API from "@/lib/api";
import { CATEGORIES, getCategoryConfig } from "@/lib/categories";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { ChevronLeft, ChevronRight, Trash2, Filter, Pencil, Minus, Plus, X, BarChart3, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, Receipt } from "lucide-react";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, Tooltip } from "recharts";

function formatAED(amount) {
  return `AED ${Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function shortAED(amount) {
  const abs = Math.abs(amount);
  if (abs >= 1000) return `${(abs / 1000).toFixed(1)}k`;
  return abs.toFixed(0);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* ─── Edit Drawer (unchanged) ─── */
function EditTransactionDrawer({ txn, open, onOpenChange, onSaved, onDeleted }) {
  const [type, setType] = useState(txn?.type || "expense");
  const [amount, setAmount] = useState(txn?.amount?.toString() || "");
  const [category, setCategory] = useState(txn?.category || "Dining");
  const [note, setNote] = useState(txn?.note || "");
  const [date, setDate] = useState(txn?.date || new Date().toISOString().split("T")[0]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (txn) {
      setType(txn.type); setAmount(txn.amount.toString()); setCategory(txn.category);
      setNote(txn.note || ""); setDate(txn.date); setConfirmDelete(false);
    }
  }, [txn]);

  const handleSave = async () => {
    if (!amount || parseFloat(amount) <= 0) { toast.error("Enter a valid amount"); return; }
    setSubmitting(true);
    try {
      await API.put(`/transactions/${txn.id}`, { type, amount: parseFloat(amount), category, note, date });
      toast.success("Transaction updated"); onOpenChange(false); onSaved?.();
    } catch { toast.error("Failed to update"); }
    setSubmitting(false);
  };

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await API.delete(`/transactions/${txn.id}`);
      toast.success("Transaction deleted"); onOpenChange(false); onDeleted?.(txn.id);
    } catch { toast.error("Failed to delete"); }
    setSubmitting(false);
  };

  if (!txn) return null;

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="bg-[#FDFBF7] max-h-[90vh]" data-testid="edit-transaction-drawer">
        <DrawerHeader className="pb-2">
          <DrawerTitle className="font-outfit text-lg">Edit Transaction</DrawerTitle>
          <DrawerDescription className="sr-only">Edit or delete this transaction</DrawerDescription>
        </DrawerHeader>
        <div className="px-4 pb-8 space-y-5 overflow-y-auto">
          <div className="flex bg-[#EDF2EE] rounded-full p-1" data-testid="edit-type-toggle">
            <button data-testid="edit-type-expense-btn" onClick={() => setType("expense")}
              className={`flex-1 py-2.5 rounded-full text-sm font-medium flex items-center justify-center gap-1.5 transition-all ${type === "expense" ? "bg-white text-[#B6463A] shadow-sm" : "text-[#68766C]"}`}>
              <Minus size={14} /> Expense
            </button>
            <button data-testid="edit-type-income-btn" onClick={() => setType("income")}
              className={`flex-1 py-2.5 rounded-full text-sm font-medium flex items-center justify-center gap-1.5 transition-all ${type === "income" ? "bg-white text-[#3D5A47] shadow-sm" : "text-[#68766C]"}`}>
              <Plus size={14} /> Income
            </button>
          </div>
          <div className="text-center" data-testid="edit-amount-section">
            <p className="text-xs text-[#68766C] uppercase tracking-widest mb-2">Amount (AED)</p>
            <input data-testid="edit-amount-input" type="number" inputMode="decimal" value={amount}
              onChange={(e) => setAmount(e.target.value)} placeholder="0.00"
              className="w-full text-center font-outfit text-4xl font-semibold bg-transparent outline-none text-[#18221B] placeholder:text-[#D0D5D1]" />
          </div>
          <div data-testid="edit-category-selector">
            <p className="text-xs text-[#68766C] uppercase tracking-widest mb-2">Category</p>
            <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto scrollbar-hide">
              {CATEGORIES.map((cat) => {
                const config = getCategoryConfig(cat); const Icon = config.icon; const selected = category === cat;
                return (
                  <button key={cat} data-testid={`edit-category-${cat.replace(/\s+/g, "-").toLowerCase()}`}
                    onClick={() => setCategory(cat)}
                    className={`category-pill flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border transition-all ${selected ? "border-[#3D5A47] bg-[#EDF2EE] text-[#3D5A47]" : "border-[#E8E6DF] bg-white text-[#68766C]"}`}>
                    <Icon size={12} style={{ color: selected ? config.color : "#68766C" }} />{cat}
                  </button>);
              })}
            </div>
          </div>
          <div className="flex gap-3">
            <input data-testid="edit-note-input" type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add note..."
              className="flex-1 px-4 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47]" />
            <input data-testid="edit-date-input" type="date" value={date} onChange={(e) => setDate(e.target.value)}
              className="w-36 px-3 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47]" />
          </div>
          <button data-testid="save-edit-btn" onClick={handleSave} disabled={submitting || !amount}
            className="w-full bg-[#18221B] text-white rounded-full py-3.5 font-medium text-sm active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm">
            {submitting ? "Saving..." : "Save Changes"}
          </button>
          {!confirmDelete ? (
            <button data-testid="delete-transaction-btn" onClick={() => setConfirmDelete(true)}
              className="w-full bg-[#F9ECEB] text-[#B6463A] rounded-full py-3 font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all">
              <Trash2 size={14} /> Delete Transaction
            </button>
          ) : (
            <div className="flex gap-3" data-testid="confirm-delete-section">
              <button data-testid="cancel-delete-btn" onClick={() => setConfirmDelete(false)}
                className="flex-1 bg-[#EDF2EE] text-[#18221B] rounded-full py-3 font-medium text-sm active:scale-[0.98] transition-all">Cancel</button>
              <button data-testid="confirm-delete-btn" onClick={handleDelete} disabled={submitting}
                className="flex-1 bg-[#B6463A] text-white rounded-full py-3 font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-60">
                <Trash2 size={14} /> Confirm
              </button>
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/* ─── Custom Tooltip ─── */
function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-[#18221B] text-white text-xs px-3 py-2 rounded-xl shadow-lg font-manrope">
      <p className="font-medium">{d.category}</p>
      <p className="font-outfit font-semibold">{formatAED(d.amount)}</p>
    </div>
  );
}

/* ─── Main Page ─── */
export default function TransactionsPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [typeFilter, setTypeFilter] = useState("all"); // "all" | "expense" | "income"
  const [catFilter, setCatFilter] = useState(null);    // null = all
  const [showChart, setShowChart] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await API.get("/transactions", { params: { month, year } });
      setItems(data);
    } catch {}
    setLoading(false);
  }, [month, year]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const prevMonth = () => { if (month === 1) { setMonth(12); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 12) { setMonth(1); setYear(y => y + 1); } else setMonth(m => m + 1); };

  /* ── Computed data ── */
  const stats = useMemo(() => {
    const income = items.filter(t => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const expense = items.filter(t => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense, count: items.length };
  }, [items]);

  const chartData = useMemo(() => {
    const map = {};
    items.forEach(t => {
      if (t.type === "expense") map[t.category] = (map[t.category] || 0) + t.amount;
    });
    return Object.entries(map)
      .map(([category, amount]) => ({ category, amount, color: getCategoryConfig(category).color }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8);
  }, [items]);

  const filtered = useMemo(() => {
    let list = items;
    if (typeFilter !== "all") list = list.filter(t => t.type === typeFilter);
    if (catFilter) list = list.filter(t => t.category === catFilter);
    return list;
  }, [items, typeFilter, catFilter]);

  const activeCategories = useMemo(() => {
    const set = new Set(items.map(t => t.category));
    return CATEGORIES.filter(c => set.has(c));
  }, [items]);

  // Group filtered by date
  const grouped = filtered.reduce((acc, txn) => { const d = txn.date; if (!acc[d]) acc[d] = []; acc[d].push(txn); return acc; }, {});
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));
  const filteredTotal = filtered.reduce((sum, t) => sum + (t.type === "expense" ? -t.amount : t.amount), 0);
  const hasFilters = typeFilter !== "all" || catFilter;

  return (
    <div className="px-4 pt-6 pb-4 space-y-4" data-testid="transactions-page">
      <h1 className="font-outfit text-xl font-semibold text-[#18221B] tracking-tight">Transactions</h1>

      {/* Month Selector */}
      <div className="flex items-center justify-between bg-white border border-black/5 rounded-2xl px-4 py-3" data-testid="month-selector">
        <button onClick={prevMonth} data-testid="prev-month-btn" className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F0EDE8] active:scale-95 transition-all">
          <ChevronLeft size={18} className="text-[#18221B]" />
        </button>
        <div className="text-center">
          <p className="font-outfit text-base font-semibold text-[#18221B]">{MONTHS[month - 1]} {year}</p>
        </div>
        <button onClick={nextMonth} data-testid="next-month-btn" className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F0EDE8] active:scale-95 transition-all">
          <ChevronRight size={18} className="text-[#18221B]" />
        </button>
      </div>

      {/* Summary Card */}
      {!loading && items.length > 0 && (
        <div className="bg-white border border-black/5 rounded-2xl p-4 animate-fade-in" data-testid="month-summary-card">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <div className="flex items-center gap-1 mb-1">
                <ArrowUpRight size={12} className="text-[#3D5A47]" />
                <span className="text-[10px] text-[#68766C] uppercase tracking-wider">Income</span>
              </div>
              <p className="font-outfit text-sm font-semibold text-[#3D5A47]">{formatAED(stats.income)}</p>
            </div>
            <div>
              <div className="flex items-center gap-1 mb-1">
                <ArrowDownRight size={12} className="text-[#B6463A]" />
                <span className="text-[10px] text-[#68766C] uppercase tracking-wider">Expenses</span>
              </div>
              <p className="font-outfit text-sm font-semibold text-[#B6463A]">{formatAED(stats.expense)}</p>
            </div>
            <div>
              <div className="flex items-center gap-1 mb-1">
                {stats.net >= 0 ? <TrendingUp size={12} className="text-[#3D5A47]" /> : <TrendingDown size={12} className="text-[#B6463A]" />}
                <span className="text-[10px] text-[#68766C] uppercase tracking-wider">Net</span>
              </div>
              <p className={`font-outfit text-sm font-semibold ${stats.net >= 0 ? "text-[#3D5A47]" : "text-[#B6463A]"}`}>
                {stats.net >= 0 ? "+" : ""}{formatAED(stats.net)}
              </p>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-black/5 flex items-center justify-between">
            <span className="text-xs text-[#68766C]">{stats.count} transaction{stats.count !== 1 ? "s" : ""}</span>
            <button data-testid="toggle-chart-btn" onClick={() => setShowChart(s => !s)}
              className={`flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full transition-all ${showChart ? "bg-[#18221B] text-white" : "bg-[#F0EDE8] text-[#68766C]"}`}>
              <BarChart3 size={12} /> {showChart ? "Hide Chart" : "Chart"}
            </button>
          </div>
        </div>
      )}

      {/* Category Chart */}
      {!loading && showChart && chartData.length > 0 && (
        <div className="bg-white border border-black/5 rounded-2xl p-4 animate-fade-in" data-testid="category-chart">
          <h3 className="font-outfit text-sm font-medium text-[#18221B] mb-3">Spending by Category</h3>
          <div style={{ width: "100%", height: Math.max(chartData.length * 36, 100) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }} barCategoryGap={6}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="category" width={80} tick={{ fontSize: 11, fill: "#68766C", fontFamily: "Manrope" }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} cursor={false} />
                <Bar dataKey="amount" radius={[0, 6, 6, 0]} maxBarSize={22}>
                  {chartData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filters */}
      {!loading && items.length > 0 && (
        <div className="space-y-2 animate-fade-in" data-testid="filters-section">
          {/* Type filter */}
          <div className="flex gap-2" data-testid="type-filter">
            {[
              { val: "all", label: "All", icon: null },
              { val: "expense", label: "Expenses", icon: Minus },
              { val: "income", label: "Income", icon: Plus },
            ].map(({ val, label, icon: Icon }) => (
              <button key={val} data-testid={`filter-type-${val}`} onClick={() => setTypeFilter(val)}
                className={`flex items-center gap-1 px-3 py-2 rounded-full text-xs font-medium border transition-all active:scale-95 ${
                  typeFilter === val ? "border-[#3D5A47] bg-[#EDF2EE] text-[#3D5A47]" : "border-[#E8E6DF] bg-white text-[#68766C]"
                }`}>
                {Icon && <Icon size={12} />} {label}
              </button>
            ))}
          </div>

          {/* Category filter */}
          {activeCategories.length > 0 && (
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1" data-testid="category-filter">
              {catFilter && (
                <button data-testid="clear-cat-filter" onClick={() => setCatFilter(null)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium border border-[#B6463A] bg-[#F9ECEB] text-[#B6463A] shrink-0 active:scale-95 transition-all">
                  <X size={10} /> Clear
                </button>
              )}
              {activeCategories.map(cat => {
                const config = getCategoryConfig(cat);
                const Icon = config.icon;
                const active = catFilter === cat;
                return (
                  <button key={cat} data-testid={`filter-cat-${cat.replace(/\s+/g, "-").toLowerCase()}`}
                    onClick={() => setCatFilter(active ? null : cat)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium border shrink-0 transition-all active:scale-95 ${
                      active ? "border-[#3D5A47] bg-[#EDF2EE] text-[#3D5A47]" : "border-[#E8E6DF] bg-white text-[#68766C]"
                    }`}>
                    <Icon size={10} style={{ color: active ? config.color : "#68766C" }} /> {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Filter active banner */}
      {hasFilters && !loading && (
        <div className="flex items-center justify-between bg-[#EDF2EE] rounded-xl px-3 py-2" data-testid="filter-banner">
          <span className="text-xs text-[#3D5A47] font-medium">
            {filtered.length} result{filtered.length !== 1 ? "s" : ""} &middot; {filteredTotal >= 0 ? "+" : ""}{formatAED(filteredTotal)}
          </span>
          <button data-testid="clear-all-filters" onClick={() => { setTypeFilter("all"); setCatFilter(null); }}
            className="text-xs text-[#B6463A] font-medium flex items-center gap-0.5">
            <X size={10} /> Clear filters
          </button>
        </div>
      )}

      {/* Transaction List */}
      {loading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map(i => <div key={i} className="h-16 bg-white rounded-xl animate-pulse" />)}</div>
      ) : sortedDates.length === 0 ? (
        <div className="text-center py-12" data-testid="no-transactions">
          {hasFilters ? (
            <>
              <Filter size={28} className="mx-auto text-[#B8C0BA] mb-2" />
              <p className="text-sm text-[#68766C]">No matching transactions</p>
              <button onClick={() => { setTypeFilter("all"); setCatFilter(null); }}
                className="mt-2 text-xs text-[#3D5A47] font-medium underline">Clear filters</button>
            </>
          ) : (
            <>
              <Receipt size={28} className="mx-auto text-[#B8C0BA] mb-2" />
              <p className="text-sm text-[#68766C]">No transactions this month</p>
            </>
          )}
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
                      <div key={txn.id} data-testid={`transaction-item-${txn.id}`}
                        onClick={() => setSelectedTxn(txn)}
                        className="flex items-center justify-between py-3 px-4 border-b border-black/5 last:border-0 cursor-pointer active:bg-[#F8F6F1] transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: config.bg }}>
                            <Icon size={16} style={{ color: config.color }} />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-[#18221B]">{txn.category}</p>
                            {txn.note && <p className="text-xs text-[#68766C] truncate max-w-[140px]">{txn.note}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`font-outfit text-sm font-semibold ${isExpense ? "text-[#B6463A]" : "text-[#3D5A47]"}`}>
                            {isExpense ? "-" : "+"}{formatAED(txn.amount)}
                          </span>
                          <Pencil size={12} className="text-[#B8C0BA]" />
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

      <EditTransactionDrawer
        txn={selectedTxn} open={!!selectedTxn}
        onOpenChange={(open) => { if (!open) setSelectedTxn(null); }}
        onSaved={fetchData}
        onDeleted={(id) => { setItems(prev => prev.filter(t => t.id !== id)); setSelectedTxn(null); }}
      />
    </div>
  );
}
