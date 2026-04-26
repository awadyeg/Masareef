import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency, formatDate, getToday } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Switch } from '../components/ui/switch';
import { Badge } from '../components/ui/badge';
import { Plus, Trash2, Edit, RefreshCw, Play, Pause } from 'lucide-react';
import { toast } from 'sonner';

export default function RecurringPage() {
  const { user } = useAuth();
  const [recurring, setRecurring] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRec, setEditingRec] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [recToDelete, setRecToDelete] = useState(null);

  const [formData, setFormData] = useState({
    amount: '',
    type: 'expense',
    category_id: '',
    description: '',
    frequency: 'monthly',
    next_date: getToday(),
    is_active: true
  });

  const currency = user?.currency || 'EGP';

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [recRes, catRes] = await Promise.all([
        api.getRecurring(),
        api.getCategories()
      ]);
      setRecurring(recRes.data);
      setCategories(catRes.data);
    } catch (error) {
      toast.error('Failed to load recurring transactions');
    }
    setLoading(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = { ...formData, amount: parseFloat(formData.amount) };
      if (editingRec) {
        await api.updateRecurring(editingRec.id, data);
        toast.success('Recurring transaction updated');
      } else {
        await api.createRecurring(data);
        toast.success('Recurring transaction created');
      }
      setDialogOpen(false);
      resetForm();
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save');
    }
  };

  const handleEdit = (rec) => {
    setEditingRec(rec);
    setFormData({
      amount: rec.amount.toString(),
      type: rec.type,
      category_id: rec.category_id,
      description: rec.description,
      frequency: rec.frequency,
      next_date: rec.next_date,
      is_active: rec.is_active
    });
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!recToDelete) return;
    try {
      await api.deleteRecurring(recToDelete.id);
      toast.success('Recurring transaction deleted');
      setDeleteDialogOpen(false);
      setRecToDelete(null);
      loadData();
    } catch (error) {
      toast.error('Failed to delete');
    }
  };

  const handleToggleActive = async (rec) => {
    try {
      await api.updateRecurring(rec.id, { is_active: !rec.is_active });
      toast.success(rec.is_active ? 'Paused' : 'Activated');
      loadData();
    } catch (error) {
      toast.error('Failed to update');
    }
  };

  const handleApply = async (rec) => {
    try {
      await api.applyRecurring(rec.id);
      toast.success('Transaction created');
      loadData();
    } catch (error) {
      toast.error('Failed to apply');
    }
  };

  const resetForm = () => {
    setEditingRec(null);
    setFormData({
      amount: '',
      type: 'expense',
      category_id: '',
      description: '',
      frequency: 'monthly',
      next_date: getToday(),
      is_active: true
    });
  };

  const incomeCategories = categories.filter(c => c.type === 'income');
  const expenseCategories = categories.filter(c => c.type === 'expense');
  const relevantCategories = formData.type === 'income' ? incomeCategories : expenseCategories;

  const activeRecurring = recurring.filter(r => r.is_active);
  const pausedRecurring = recurring.filter(r => !r.is_active);

  const frequencyLabels = {
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
    yearly: 'Yearly'
  };

  return (
    <div className="space-y-6" data-testid="recurring-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Recurring Transactions</h1>
          <p className="text-muted-foreground">Automate your regular income and expenses</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button data-testid="add-recurring-btn">
              <Plus className="w-4 h-4 mr-2" />
              Add Recurring
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{editingRec ? 'Edit Recurring' : 'Add Recurring Transaction'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select value={formData.type} onValueChange={(v) => setFormData({ ...formData, type: v, category_id: '' })}>
                    <SelectTrigger data-testid="recurring-type-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="expense">Expense</SelectItem>
                      <SelectItem value="income">Income</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Frequency</Label>
                  <Select value={formData.frequency} onValueChange={(v) => setFormData({ ...formData, frequency: v })}>
                    <SelectTrigger data-testid="recurring-frequency-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="yearly">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Amount ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  required
                  data-testid="recurring-amount-input"
                />
              </div>

              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={formData.category_id} onValueChange={(v) => setFormData({ ...formData, category_id: v })}>
                  <SelectTrigger data-testid="recurring-category-select">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {relevantCategories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Description</Label>
                <Input
                  placeholder="e.g., Monthly Rent"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                  data-testid="recurring-description-input"
                />
              </div>

              <div className="space-y-2">
                <Label>Next Due Date</Label>
                <Input
                  type="date"
                  value={formData.next_date}
                  onChange={(e) => setFormData({ ...formData, next_date: e.target.value })}
                  required
                  data-testid="recurring-date-input"
                />
              </div>

              <div className="flex items-center justify-between">
                <Label>Active</Label>
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                  data-testid="recurring-active-switch"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => { setDialogOpen(false); resetForm(); }}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" data-testid="save-recurring-btn">
                  {editingRec ? 'Update' : 'Create'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Total Recurring</p>
            <p className="text-2xl font-bold">{recurring.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Active</p>
            <p className="text-2xl font-bold text-green-500">{activeRecurring.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Paused</p>
            <p className="text-2xl font-bold text-muted-foreground">{pausedRecurring.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Recurring List */}
      <Card>
        <CardHeader>
          <CardTitle>Your Recurring Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : recurring.length > 0 ? (
            <div className="space-y-3">
              {recurring.map((rec) => (
                <div 
                  key={rec.id} 
                  className={`flex items-center justify-between p-4 rounded-lg border ${rec.is_active ? 'bg-card' : 'bg-muted/50 opacity-70'}`}
                  data-testid={`recurring-item-${rec.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${rec.type === 'income' ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
                      <RefreshCw className={`w-5 h-5 ${rec.type === 'income' ? 'text-green-500' : 'text-red-500'}`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{rec.description}</p>
                        <Badge variant={rec.is_active ? 'default' : 'secondary'}>
                          {rec.is_active ? 'Active' : 'Paused'}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{rec.category_name}</span>
                        <span>•</span>
                        <span>{frequencyLabels[rec.frequency]}</span>
                        <span>•</span>
                        <span>Next: {formatDate(rec.next_date)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className={`font-mono font-semibold ${rec.type === 'income' ? 'text-green-500' : 'text-red-500'}`}>
                      {rec.type === 'income' ? '+' : '-'}{formatCurrency(rec.amount, currency)}
                    </p>
                    <div className="flex items-center gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => handleApply(rec)}
                        title="Apply now"
                        data-testid={`apply-recurring-${rec.id}`}
                      >
                        <Play className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => handleToggleActive(rec)}
                        title={rec.is_active ? 'Pause' : 'Activate'}
                        data-testid={`toggle-recurring-${rec.id}`}
                      >
                        {rec.is_active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(rec)} data-testid={`edit-recurring-${rec.id}`}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-destructive hover:text-destructive"
                        onClick={() => { setRecToDelete(rec); setDeleteDialogOpen(true); }}
                        data-testid={`delete-recurring-${rec.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <RefreshCw className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No recurring transactions yet</p>
              <p className="text-sm mt-1">Set up automatic transactions for regular income and expenses</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Recurring Transaction</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Are you sure you want to delete "{recToDelete?.description}"?
          </p>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" className="flex-1" onClick={handleDelete} data-testid="confirm-delete-recurring-btn">
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
