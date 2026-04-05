import { useState, useEffect, useCallback } from "react";
import API from "@/lib/api";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { Plus, Calendar, Trash2, ChevronRight, HandCoins, Banknote } from "lucide-react";
import { toast } from "sonner";

function formatAED(n) {
  return `AED ${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function LoanCard({ loan, onClick }) {
  const pct = loan.total_amount > 0 ? Math.min((loan.paid_amount / loan.total_amount) * 100, 100) : 0;
  const remaining = loan.total_amount - loan.paid_amount;
  const isOverdue = loan.due_date && new Date(loan.due_date) < new Date() && loan.status === "active";

  return (
    <div
      data-testid={`loan-card-${loan.id}`}
      onClick={onClick}
      className="bg-white border border-black/5 rounded-2xl p-4 card-press cursor-pointer"
    >
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-sm font-semibold text-[#18221B]">{loan.person_name}</p>
          {loan.note && <p className="text-xs text-[#68766C] truncate max-w-[180px]">{loan.note}</p>}
        </div>
        <ChevronRight size={16} className="text-[#B8C0BA]" />
      </div>
      <div className="flex justify-between items-baseline mb-2">
        <span className="font-outfit text-lg font-semibold text-[#18221B]">{formatAED(remaining)}</span>
        <span className="text-xs text-[#68766C]">of {formatAED(loan.total_amount)}</span>
      </div>
      <Progress value={pct} className="h-2 bg-[#F0EDE8]" />
      <div className="flex justify-between items-center mt-2">
        <span className="text-[10px] text-[#68766C] uppercase tracking-wider">{Math.round(pct)}% paid</span>
        {loan.due_date && (
          <span className={`flex items-center gap-1 text-[10px] ${isOverdue ? "text-[#B6463A] font-semibold" : "text-[#68766C]"}`}>
            <Calendar size={10} />
            {isOverdue ? "Overdue" : `Due ${new Date(loan.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
          </span>
        )}
      </div>
    </div>
  );
}

export default function LoansPage() {
  const [tab, setTab] = useState("owes_me");
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [detailLoan, setDetailLoan] = useState(null);
  const [payments, setPayments] = useState([]);
  const [addForm, setAddForm] = useState({ person_name: "", total_amount: "", due_date: "", note: "" });
  const [payForm, setPayForm] = useState({ amount: "", date: new Date().toISOString().split("T")[0], note: "" });
  const [submitting, setSubmitting] = useState(false);

  const fetchLoans = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await API.get("/loans", { params: { type: tab } });
      setLoans(data);
    } catch {}
    setLoading(false);
  }, [tab]);

  useEffect(() => { fetchLoans(); }, [fetchLoans]);

  const openDetail = async (loan) => {
    setDetailLoan(loan);
    try {
      const { data } = await API.get(`/loans/${loan.id}/payments`);
      setPayments(data);
    } catch { setPayments([]); }
  };

  const handleAddLoan = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await API.post("/loans", { type: tab, person_name: addForm.person_name, total_amount: parseFloat(addForm.total_amount), due_date: addForm.due_date || null, note: addForm.note });
      setShowAdd(false);
      setAddForm({ person_name: "", total_amount: "", due_date: "", note: "" });
      fetchLoans();
      toast.success("Loan added");
    } catch { toast.error("Failed to add loan"); }
    setSubmitting(false);
  };

  const handleAddPayment = async (e) => {
    e.preventDefault();
    if (!detailLoan) return;
    setSubmitting(true);
    try {
      await API.post(`/loans/${detailLoan.id}/payments`, { amount: parseFloat(payForm.amount), date: payForm.date, note: payForm.note });
      setPayForm({ amount: "", date: new Date().toISOString().split("T")[0], note: "" });
      const { data: updatedLoan } = await API.get(`/loans/${detailLoan.id}`);
      setDetailLoan(updatedLoan);
      setPayments(updatedLoan.payments || []);
      fetchLoans();
      toast.success("Payment recorded");
    } catch { toast.error("Failed to add payment"); }
    setSubmitting(false);
  };

  const handleDeleteLoan = async () => {
    if (!detailLoan) return;
    try {
      await API.delete(`/loans/${detailLoan.id}`);
      setDetailLoan(null);
      fetchLoans();
      toast.success("Loan deleted");
    } catch { toast.error("Failed to delete"); }
  };

  const totalRemaining = loans.reduce((s, l) => s + (l.total_amount - l.paid_amount), 0);

  return (
    <div className="px-4 pt-6 pb-4" data-testid="loans-page">
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-outfit text-xl font-semibold text-[#18221B] tracking-tight">Loans</h1>
        <button
          data-testid="add-loan-btn"
          onClick={() => setShowAdd(true)}
          className="w-9 h-9 rounded-full bg-[#18221B] flex items-center justify-center active:scale-95 transition-all"
        >
          <Plus size={18} className="text-white" />
        </button>
      </div>

      <Tabs value={tab} onValueChange={setTab} data-testid="loan-tabs">
        <TabsList className="w-full bg-[#EDF2EE] rounded-full p-1 h-auto">
          <TabsTrigger value="owes_me" className="flex-1 rounded-full py-2 text-xs data-[state=active]:bg-white data-[state=active]:shadow-sm" data-testid="owes-me-tab">
            <HandCoins size={14} className="mr-1.5" /> Owes Me
          </TabsTrigger>
          <TabsTrigger value="i_owe" className="flex-1 rounded-full py-2 text-xs data-[state=active]:bg-white data-[state=active]:shadow-sm" data-testid="i-owe-tab">
            <Banknote size={14} className="mr-1.5" /> I Owe
          </TabsTrigger>
        </TabsList>

        {["owes_me", "i_owe"].map(t => (
          <TabsContent key={t} value={t} className="mt-4">
            {!loading && loans.length > 0 && (
              <div className="bg-white/60 rounded-2xl px-4 py-3 mb-4" data-testid="loans-total">
                <p className="text-xs text-[#68766C] uppercase tracking-wider">{t === "owes_me" ? "Total owed to you" : "Total you owe"}</p>
                <p className={`font-outfit text-xl font-semibold ${t === "owes_me" ? "text-[#3D5A47]" : "text-[#B6463A]"}`}>{formatAED(totalRemaining)}</p>
              </div>
            )}
            {loading ? (
              <div className="space-y-3">{[1, 2].map(i => <div key={i} className="h-24 bg-white rounded-2xl animate-pulse" />)}</div>
            ) : loans.length === 0 ? (
              <div className="text-center py-16" data-testid="no-loans">
                <HandCoins size={32} className="mx-auto text-[#B8C0BA] mb-3" />
                <p className="text-sm text-[#68766C]">No {t === "owes_me" ? "loans owed to you" : "loans you owe"}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {loans.map(loan => <LoanCard key={loan.id} loan={loan} onClick={() => openDetail(loan)} />)}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>

      {/* Add Loan Drawer */}
      <Drawer open={showAdd} onOpenChange={setShowAdd}>
        <DrawerContent className="bg-[#FDFBF7]" data-testid="add-loan-drawer">
          <DrawerHeader>
            <DrawerTitle className="font-outfit">New Loan</DrawerTitle>
            <DrawerDescription>{tab === "owes_me" ? "Someone owes you money" : "You owe someone money"}</DrawerDescription>
          </DrawerHeader>
          <form onSubmit={handleAddLoan} className="px-4 pb-8 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#68766C] mb-1.5 uppercase tracking-wider">Person Name</label>
              <input data-testid="loan-person-input" type="text" required value={addForm.person_name} onChange={e => setAddForm(f => ({ ...f, person_name: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47]" placeholder="Name" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#68766C] mb-1.5 uppercase tracking-wider">Amount (AED)</label>
              <input data-testid="loan-amount-input" type="number" required min="0.01" step="0.01" value={addForm.total_amount} onChange={e => setAddForm(f => ({ ...f, total_amount: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] font-outfit text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47]" placeholder="0.00" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#68766C] mb-1.5 uppercase tracking-wider">Due Date (optional)</label>
              <input data-testid="loan-due-date-input" type="date" value={addForm.due_date} onChange={e => setAddForm(f => ({ ...f, due_date: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#68766C] mb-1.5 uppercase tracking-wider">Note (optional)</label>
              <input data-testid="loan-note-input" type="text" value={addForm.note} onChange={e => setAddForm(f => ({ ...f, note: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20 focus:border-[#3D5A47]" placeholder="Optional note" />
            </div>
            <button data-testid="submit-loan-btn" type="submit" disabled={submitting}
              className="w-full bg-[#18221B] text-white rounded-full py-3.5 font-medium text-sm active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm">
              {submitting ? "Saving..." : "Add Loan"}
            </button>
          </form>
        </DrawerContent>
      </Drawer>

      {/* Loan Detail Drawer */}
      <Drawer open={!!detailLoan} onOpenChange={(open) => { if (!open) setDetailLoan(null); }}>
        <DrawerContent className="bg-[#FDFBF7] max-h-[85vh]" data-testid="loan-detail-drawer">
          {detailLoan && (
            <>
              <DrawerHeader>
                <DrawerTitle className="font-outfit">{detailLoan.person_name}</DrawerTitle>
                <DrawerDescription>{detailLoan.type === "owes_me" ? "Owes you" : "You owe"} {formatAED(detailLoan.total_amount)}</DrawerDescription>
              </DrawerHeader>
              <div className="px-4 pb-8 space-y-4 overflow-y-auto">
                {/* Progress */}
                <div className="bg-white border border-black/5 rounded-2xl p-4">
                  <div className="flex justify-between items-baseline mb-2">
                    <span className="text-sm font-medium text-[#18221B]">Paid: {formatAED(detailLoan.paid_amount || 0)}</span>
                    <span className="text-xs text-[#68766C]">of {formatAED(detailLoan.total_amount)}</span>
                  </div>
                  <Progress value={detailLoan.total_amount > 0 ? Math.min((detailLoan.paid_amount || 0) / detailLoan.total_amount * 100, 100) : 0} className="h-2.5 bg-[#F0EDE8]" />
                  <p className="text-xs text-[#68766C] mt-2">Remaining: {formatAED(detailLoan.total_amount - (detailLoan.paid_amount || 0))}</p>
                </div>

                {/* Add Payment */}
                {detailLoan.status === "active" && (
                  <form onSubmit={handleAddPayment} className="bg-white border border-black/5 rounded-2xl p-4 space-y-3" data-testid="add-payment-form">
                    <p className="text-xs font-semibold text-[#68766C] uppercase tracking-wider">Record Payment</p>
                    <div className="flex gap-2">
                      <input data-testid="payment-amount-input" type="number" required min="0.01" step="0.01" value={payForm.amount} onChange={e => setPayForm(f => ({ ...f, amount: e.target.value }))}
                        className="flex-1 px-3 py-2.5 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] font-outfit font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20" placeholder="Amount" />
                      <input data-testid="payment-date-input" type="date" required value={payForm.date} onChange={e => setPayForm(f => ({ ...f, date: e.target.value }))}
                        className="w-36 px-3 py-2.5 rounded-xl border border-[#E8E6DF] bg-white text-[#18221B] text-sm focus:outline-none focus:ring-2 focus:ring-[#3D5A47]/20" />
                    </div>
                    <button data-testid="submit-payment-btn" type="submit" disabled={submitting}
                      className="w-full bg-[#3D5A47] text-white rounded-full py-2.5 font-medium text-sm active:scale-[0.98] transition-all disabled:opacity-60">
                      {submitting ? "Saving..." : "Add Payment"}
                    </button>
                  </form>
                )}

                {/* Payment History */}
                {payments.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-[#68766C] uppercase tracking-wider mb-2">Payment History</p>
                    <div className="bg-white border border-black/5 rounded-2xl overflow-hidden">
                      {payments.map(p => (
                        <div key={p.id} className="flex items-center justify-between py-3 px-4 border-b border-black/5 last:border-0">
                          <div>
                            <p className="text-sm font-medium text-[#3D5A47]">{formatAED(p.amount)}</p>
                            {p.note && <p className="text-xs text-[#68766C]">{p.note}</p>}
                          </div>
                          <span className="text-xs text-[#68766C]">{new Date(p.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Delete */}
                <button data-testid="delete-loan-btn" onClick={handleDeleteLoan}
                  className="w-full bg-[#F9ECEB] text-[#B6463A] rounded-full py-3 font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all">
                  <Trash2 size={14} /> Delete Loan
                </button>
              </div>
            </>
          )}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
