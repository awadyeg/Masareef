import { useState, useCallback } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";
import TransactionsPage from "@/pages/TransactionsPage";
import LoansPage from "@/pages/LoansPage";
import ProfilePage from "@/pages/ProfilePage";
import BottomNav from "@/components/BottomNav";
import QuickAddDrawer from "@/components/QuickAddDrawer";

function ProtectedLayout() {
  const { user, loading } = useAuth();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleSuccess = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#3D5A47] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen bg-[#FDFBF7] max-w-md mx-auto relative pb-20" data-testid="app-layout">
      <Routes>
        <Route path="/" element={<DashboardPage key={refreshKey} />} />
        <Route path="/transactions" element={<TransactionsPage key={refreshKey} />} />
        <Route path="/loans" element={<LoansPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <QuickAddDrawer open={quickAddOpen} onOpenChange={setQuickAddOpen} onSuccess={handleSuccess} />
      <BottomNav onQuickAdd={() => setQuickAddOpen(true)} />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/*" element={<ProtectedLayout />} />
        </Routes>
        <Toaster position="top-center" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
