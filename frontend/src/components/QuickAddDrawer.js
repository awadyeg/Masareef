import { useState } from "react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { CATEGORIES, getCategoryConfig } from "@/lib/categories";
import API from "@/lib/api";
import { toast } from "sonner";
import { Minus, Plus } from "lucide-react";

export default function QuickAddDrawer({ open, onOpenChange, onSuccess }) {
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Dining");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    setSubmitting(true);
    try {
      await API.post("/transactions", {
        type,
        amount: parseFloat(amount),
        category,
        note,
        date,
      });
      toast.success(`${type === "expense" ? "Expense" : "Income"} added`);
      setAmount("");
      setNote("");
      setCategory("Dining");
      setDate(new Date().toISOString().split("T")[0]);
      onOpenChange(false);
      onSuccess?.();
    } catch {
      toast.error("Failed to save");
    }
    setSubmitting(false);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="bg-[#FDFBF7]" data-testid="quick-add-drawer">
        <DrawerHeader className="pb-2">
          <DrawerTitle className="font-outfit text-lg">Add Transaction</DrawerTitle>
          <DrawerDescription className="sr-only">Add a new transaction</DrawerDescription>
        </DrawerHeader>

        <div className="px-4 pb-8 space-y-5">
          {/* Type Toggle */}
          <div className="flex bg-[#EDF2EE] rounded-full p-1" data-testid="type-toggle">
            <button
              data-testid="type-expense-btn"
              onClick={() => setType("expense")}
              className={`flex-1 py-2.5 rounded-full text-sm font-medium flex items-center justify-center gap-1.5 transition-all ${type === "expense" ? "bg-white text-[#B6463A] shadow-sm" : "text-[#68766C]"}`}
            >
              <Minus size={14} /> Expense
            </button>
            <button
              data-testid="type-income-btn"
              onClick={() => setType("income")}
              className={`flex-1 py-2.5 rounded-full text-sm font-medium flex items-center justify-center gap-1.5 transition-all ${type === "income" ? "bg-white text-[#3D5A47] shadow-sm" : "text-[#68766C]"}`}
            >
              <Plus size={14} /> Income
            </button>
          </div>

          {/* Amount Input */}
          <div className="text-center" data-testid="amount-section">
            <p className="text-xs text-[#68766C] uppercase tracking-widest mb-2">Amount (AED)</p>
            <input
              data-testid="transaction-amount-input"
              type="number"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full text-center font-outfit text-5xl font-semibold bg-transparent outline-none text-[#18221B] placeholder:text-[#D0D5D1]"
              autoFocus
            />
          </div>

          {/* Category Chips */}
          <div data-testid="category-selector">
            <p className="text-xs text-[#68766C] uppercase tracking-widest mb-2">Category</p>
            <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto scrollbar-hide">
              {CATEGORIES.map((cat) => {
                const config = getCategoryConfig(cat);
                const Icon = config.icon;
                const selected = category === cat;
                return (
                  <button
                    key={cat}
                    data-testid={`category-${cat.replace(/\s+/g, "-").toLowerCase()}`}
                    onClick={() => setCategory(cat)}
                    className={`category-pill flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border transition-all ${
                      selected
                        ? "border-[#3D5A47] bg-[#EDF2EE] text-[#3D5A47]"
                        : "border-[#E8E6DF] bg-white text-[#68766C]"
                    }`}
                  >
                    <Icon size={12} style={{ color: selected ? config.color : "#68766C" }} />
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Note & Date */}
          <div className="flex gap-3">
            <input
              data-testid="transaction-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add note..."
              className="flex-1 px-4 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47]"
            />
            <input
              data-testid="transaction-date-input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-36 px-3 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47]"
            />
          </div>

          {/* Submit */}
          <button
            data-testid="submit-transaction-btn"
            onClick={handleSubmit}
            disabled={submitting || !amount}
            className="w-full bg-[#18221B] text-white rounded-full py-3.5 font-medium text-sm active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm"
          >
            {submitting ? "Saving..." : `Add ${type === "expense" ? "Expense" : "Income"}`}
          </button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
