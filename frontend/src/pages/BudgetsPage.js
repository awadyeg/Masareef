import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Progress } from '../components/ui/progress';
import { Plus, Trash2, Edit, Target, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

export default function BudgetsPage() {
  const { user } = useAuth();
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [budgetToDelete, setBudgetToDelete] = useState(null);

  const [formData, setFormData] = useState({
    category_id: '',
    amount: '',
    period: 'monthly'
  });

  const currency = user?.currency || 'EGP';

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [budgetRes, catRes] = await Promise.all([
        api.getBudgets(),
        api.getCategories()
      ]);
      setBudgets(budgetRes.data);
      setCategories(catRes.data.filter(c => c.type === 'expense'));
    } catch (error) {
      toast.error('Failed to load budgets');
    }
    setLoading(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = { ...formData, amount: parseFloat(formData.amount) };
      if (editingBudget) {
        await api.updateBudget(editingBudget.id, data);
        toast.success('Budget updated');
      } else {
        await api.createBudget(data);
        toast.success('Budget created');
      }
      setDialogOpen(false);
      resetForm();
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save budget');
    }
  };

  const handleEdit = (budget) => {
    setEditingBudget(budget);
    setFormData({
      category_id: budget.category_id,
      amount: budget.amount.toString(),
      period: budget.period
    });
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!budgetToDelete) return;
    try {
      await api.deleteBudget(budgetToDelete.id);
      toast.success('Budget deleted');
      setDeleteDialogOpen(false);
      setBudgetToDelete(null);
      loadData();
    } catch (error) {
      toast.error('Failed to delete budget');
    }
  };

  const resetForm = () => {
    setEditingBudget(null);
    setFormData({
      category_id: '',
      amount: '',
      period: 'monthly'
    });
  };

  // Get categories that don't have a budget yet (for same period)
  const availableCategories = categories.filter(cat => 
    !budgets.some(b => b.category_id === cat.id && b.period === formData.period) ||
    editingBudget?.category_id === cat.id
  );

  const totalBudget = budgets.reduce((sum, b) => sum + b.amount, 0);
  const totalSpent = budgets.reduce((sum, b) => sum + b.spent, 0);
  const overBudgetCount = budgets.filter(b => b.spent > b.amount).length;

  return (
    <div className="space-y-6" data-testid="budgets-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Budget Goals</h1>
          <p className="text-muted-foreground">Set spending limits and track your progress</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button data-testid="add-budget-btn">
              <Plus className="w-4 h-4 mr-2" />
              Add Budget
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{editingBudget ? 'Edit Budget' : 'Add Budget'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={formData.category_id} onValueChange={(v) => setFormData({ ...formData, category_id: v })}>
                  <SelectTrigger data-testid="budget-category-select">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCategories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Budget Amount ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  required
                  data-testid="budget-amount-input"
                />
              </div>

              <div className="space-y-2">
                <Label>Period</Label>
                <Select value={formData.period} onValueChange={(v) => setFormData({ ...formData, period: v })}>
                  <SelectTrigger data-testid="budget-period-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-3 pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => { setDialogOpen(false); resetForm(); }}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" data-testid="save-budget-btn">
                  {editingBudget ? 'Update' : 'Create'} Budget
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Budget</p>
              <p className="text-xl font-bold font-mono">{formatCurrency(totalBudget, currency)}</p>
            </div>
            <Target className="w-8 h-8 text-primary/30" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Spent</p>
              <p className="text-xl font-bold font-mono">{formatCurrency(totalSpent, currency)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">
                {totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0}% of budget
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Over Budget</p>
              <p className={`text-xl font-bold font-mono ${overBudgetCount > 0 ? 'text-red-500' : 'text-green-500'}`}>
                {overBudgetCount} {overBudgetCount === 1 ? 'category' : 'categories'}
              </p>
            </div>
            {overBudgetCount > 0 && <AlertTriangle className="w-8 h-8 text-red-500/30" />}
          </CardContent>
        </Card>
      </div>

      {/* Budgets Grid */}
      <Card>
        <CardHeader>
          <CardTitle>Your Budgets</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : budgets.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {budgets.map((budget) => {
                const percentage = Math.min((budget.spent / budget.amount) * 100, 100);
                const isOverBudget = budget.spent > budget.amount;
                const remaining = budget.amount - budget.spent;
                
                return (
                  <div 
                    key={budget.id} 
                    className="p-4 rounded-lg border bg-card hover:shadow-md transition-shadow"
                    data-testid={`budget-item-${budget.id}`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="font-semibold">{budget.category_name}</h3>
                        <p className="text-xs text-muted-foreground capitalize">{budget.period}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(budget)} data-testid={`edit-budget-${budget.id}`}>
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="text-destructive hover:text-destructive"
                          onClick={() => { setBudgetToDelete(budget); setDeleteDialogOpen(true); }}
                          data-testid={`delete-budget-${budget.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Spent</span>
                        <span className={`font-mono font-medium ${isOverBudget ? 'text-red-500' : ''}`}>
                          {formatCurrency(budget.spent, currency)}
                        </span>
                      </div>
                      
                      <Progress 
                        value={percentage} 
                        className={`h-3 ${isOverBudget ? '[&>div]:bg-red-500' : ''}`}
                      />
                      
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Budget</span>
                        <span className="font-mono">{formatCurrency(budget.amount, currency)}</span>
                      </div>
                      
                      {isOverBudget ? (
                        <div className="flex items-center gap-2 text-red-500 text-sm">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Over budget by {formatCurrency(Math.abs(remaining), currency)}</span>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {formatCurrency(remaining, currency)} remaining
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Target className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No budgets set yet</p>
              <p className="text-sm mt-1">Create budgets to track your spending limits</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Budget</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Are you sure you want to delete the budget for "{budgetToDelete?.category_name}"?
          </p>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" className="flex-1" onClick={handleDelete} data-testid="confirm-delete-budget-btn">
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
