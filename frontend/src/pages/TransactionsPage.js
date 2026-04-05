import { useState, useEffect, useCallback } from "react";
import API from "@/lib/api";
import { CATEGORIES, getCategoryConfig } from "@/lib/categories";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { ChevronLeft, ChevronRight, Trash2, Filter, Pencil, Minus, Plus } from "lucide-react";
import { toast } from "sonner";

function formatAED(amount) {
  return `AED ${Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function EditTransactionDrawer({ txn, open, onOpenChange, onSaved, onDeleted }) {
  const [type, setType] = useState(txn?.type || "expense");
  const [amount, setAmount] = useState(txn?.amount?.toString() || "");
  const [category, setCategory] = useState(txn?.category || "Dining");
  const [note, setNote] = useState(txn?.note || "");
  const [date, setDate] = useState(txn?.date || new Date().toISOString().split("T")[0]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Sync form when txn changes
  useEffect(() => {
    if (txn) {
      setType(txn.type);
      setAmount(txn.amount.toString());
      setCategory(txn.category);
      setNote(txn.note || "");
      setDate(txn.date);
      setConfirmDelete(false);
    }
  }, [txn]);

  const handleSave = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    setSubmitting(true);
    try {
      await API.put(`/transactions/${txn.id}`, { type, amount: parseFloat(amount), category, note, date });
      toast.success("Transaction updated");
      onOpenChange(false);
      onSaved?.();
    } catch {
      toast.error("Failed to update");
    }
    setSubmitting(false);
  };

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await API.delete(`/transactions/${txn.id}`);
      toast.success("Transaction deleted");
      onOpenChange(false);
      onDeleted?.(txn.id);
    } catch {
      toast.error("Failed to delete");
    }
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
          {/* Type Toggle */}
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

          {/* Amount */}
          <div className="text-center" data-testid="edit-amount-section">
            <p className="text-xs text-[#68766C] uppercase tracking-widest mb-2">Amount (AED)</p>
            <input data-testid="edit-amount-input" type="number" inputMode="decimal" value={amount}
              onChange={(e) => setAmount(e.target.value)} placeholder="0.00"
              className="w-full text-center font-outfit text-4xl font-semibold bg-transparent outline-none text-[#18221B] placeholder:text-[#D0D5D1]" />
          </div>

          {/* Category Chips */}
          <div data-testid="edit-category-selector">
            <p className="text-xs text-[#68766C] uppercase tracking-widest mb-2">Category</p>
            <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto scrollbar-hide">
              {CATEGORIES.map((cat) => {
                const config = getCategoryConfig(cat);
                const Icon = config.icon;
                const selected = category === cat;
                return (
                  <button key={cat} data-testid={`edit-category-${cat.replace(/\s+/g, "-").toLowerCase()}`}
                    onClick={() => setCategory(cat)}
                    className={`category-pill flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border transition-all ${
                      selected ? "border-[#3D5A47] bg-[#EDF2EE] text-[#3D5A47]" : "border-[#E8E6DF] bg-white text-[#68766C]"
                    }`}>
                    <Icon size={12} style={{ color: selected ? config.color : "#68766C" }} />
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Note & Date */}
          <div className="flex gap-3">
            <input data-testid="edit-note-input" type="text" value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="Add note..."
              className="flex-1 px-4 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47]" />
            <input data-testid="edit-date-input" type="date" value={date} onChange={(e) => setDate(e.target.value)}
              className="w-36 px-3 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47]" />
          </div>

          {/* Save */}
          <button data-testid="save-edit-btn" onClick={handleSave} disabled={submitting || !amount}
            className="w-full bg-[#18221B] text-white rounded-full py-3.5 font-medium text-sm active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm">
            {submitting ? "Saving..." : "Save Changes"}
          </button>

          {/* Delete */}
          {!confirmDelete ? (
            <button data-testid="delete-transaction-btn" onClick={() => setConfirmDelete(true)}
              className="w-full bg-[#F9ECEB] text-[#B6463A] rounded-full py-3 font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all">
              <Trash2 size={14} /> Delete Transaction
            </button>
          ) : (
            <div className="flex gap-3" data-testid="confirm-delete-section">
              <button data-testid="cancel-delete-btn" onClick={() => setConfirmDelete(false)}
                className="flex-1 bg-[#EDF2EE] text-[#18221B] rounded-full py-3 font-medium text-sm active:scale-[0.98] transition-all">
                Cancel
              </button>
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

export default function TransactionsPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTxn, setSelectedTxn] = useState(null);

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
                      <div
                        key={txn.id}
                        data-testid={`transaction-item-${txn.id}`}
                        onClick={() => setSelectedTxn(txn)}
                        className="flex items-center justify-between py-3 px-4 border-b border-black/5 last:border-0 cursor-pointer active:bg-[#F8F6F1] transition-colors"
                      >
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

      {/* Edit / Delete Drawer */}
      <EditTransactionDrawer
        txn={selectedTxn}
        open={!!selectedTxn}
        onOpenChange={(open) => { if (!open) setSelectedTxn(null); }}
        onSaved={fetchData}
        onDeleted={(id) => { setItems(prev => prev.filter(t => t.id !== id)); setSelectedTxn(null); }}
      />
    </div>
  );
}
