import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Plus, Trash2, Edit, Tag } from 'lucide-react';
import { toast } from 'sonner';

const ICON_OPTIONS = [
  'Wallet', 'Briefcase', 'Heart', 'PiggyBank', 'Plus', 'Home', 'Flame', 'Zap',
  'Wifi', 'CreditCard', 'ShoppingCart', 'Car', 'Users', 'Coffee', 'ShoppingBag',
  'Dumbbell', 'MoreHorizontal', 'Gift', 'Music', 'Book', 'Plane', 'Utensils'
];

const COLOR_OPTIONS = [
  '#22c55e', '#ef4444', '#3b82f6', '#f97316', '#eab308', '#8b5cf6', '#ec4899',
  '#10b981', '#f43f5e', '#6366f1', '#14b8a6', '#f59e0b', '#84cc16', '#d946ef',
  '#0ea5e9', '#64748b', '#a855f7', '#06b6d4'
];

const EXPENSE_LAYOUT = [
  { main: 'Rental', subs: ['Rental', 'Rent & Water bill', 'Gas Bill', 'Electricity Bill'] },
  { main: 'Telecom, Internet & Subscriptions', subs: ['Telecom, Internet & Subscriptions', "Awady's Telecome Bills", "Mai's Telecome Bills", 'Home Internet', 'App Subscriptions'] },
  { main: 'Grocceries & Pharma', subs: ['Grocceries & Pharma', 'Grocceries', 'Vegs & Fruits', 'Meat', 'Pharma & Self Care', 'Other'] },
  { main: 'Transportation & Family Expenses', subs: ['Transportation & Family Expenses', 'Travel', 'Internal', 'Sadat Family', 'Alex Family'] },
  { main: 'Pocket Money & Going out', subs: ['Pocket Money & Going out', "Awady's Pocket Money", "Mai's Pocket Money", 'Hanging Out'] },
  { main: 'Other expenses', subs: ['Other expenses', 'GYM', 'Online Orders (Amazin, Shein,..)', 'Other', 'Untracked'] }
];

const INCOME_LAYOUT = [
  { main: 'Incomes', subs: ['Incomes', 'Monthly Salary', 'Bro', 'Financial help from family', 'Withdrawals from savings', 'Other'] }
];

const normalizeName = (value) => (value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const buildCategoryGroups = (layout, pool, ungroupedLabel) => {
  const byNorm = new Map();
  pool.forEach((category) => {
    const key = normalizeName(category.name);
    const list = byNorm.get(key) || [];
    list.push(category);
    byNorm.set(key, list);
  });

  const used = new Set();
  const groups = layout.map((group, groupIndex) => {
    const rows = group.subs.map((name, rowIndex) => {
      const candidates = byNorm.get(normalizeName(name)) || [];
      const category = candidates.find((item) => !used.has(item.id)) || null;
      if (category) used.add(category.id);
      return {
        key: `${groupIndex}-${rowIndex}`,
        label: name,
        category,
        missing: !category
      };
    });
    return {
      key: `group-${groupIndex}`,
      main: group.main,
      rows
    };
  });

  const ungrouped = pool
    .filter((category) => !used.has(category.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((category) => ({
      key: `extra-${category.id}`,
      label: category.name,
      category,
      missing: false
    }));

  if (ungrouped.length > 0) {
    groups.push({
      key: 'group-ungrouped',
      main: ungroupedLabel,
      rows: ungrouped
    });
  }

  return groups;
};

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [catToDelete, setCatToDelete] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    type: 'expense',
    icon: 'Wallet',
    color: '#22c55e'
  });

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const res = await api.getCategories();
      setCategories(res.data);
    } catch (error) {
      toast.error('Failed to load categories');
    }
    setLoading(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingCat) {
        await api.updateCategory(editingCat.id, formData);
        toast.success('Category updated');
      } else {
        await api.createCategory(formData);
        toast.success('Category created');
      }
      setDialogOpen(false);
      resetForm();
      loadCategories();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save category');
    }
  };

  const handleEdit = (cat) => {
    setEditingCat(cat);
    setFormData({
      name: cat.name,
      type: cat.type,
      icon: cat.icon,
      color: cat.color
    });
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!catToDelete) return;
    try {
      await api.deleteCategory(catToDelete.id);
      toast.success('Category deleted');
      setDeleteDialogOpen(false);
      setCatToDelete(null);
      loadCategories();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to delete category');
    }
  };

  const resetForm = () => {
    setEditingCat(null);
    setFormData({
      name: '',
      type: 'expense',
      icon: 'Wallet',
      color: '#22c55e'
    });
  };

  const incomeCategories = categories.filter(c => c.type === 'income');
  const expenseCategories = categories.filter(c => c.type === 'expense');
  const expenseGroups = buildCategoryGroups(EXPENSE_LAYOUT, expenseCategories, 'Other / Ungrouped');
  const incomeGroups = buildCategoryGroups(INCOME_LAYOUT, incomeCategories, 'Other Income / Ungrouped');

  const CategoryCard = ({ cat }) => (
    <div 
      className="flex items-center justify-between p-4 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors"
      data-testid={`category-item-${cat.id}`}
    >
      <div className="flex items-center gap-3">
        <div 
          className="w-10 h-10 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: `${cat.color}20` }}
        >
          <Tag className="w-5 h-5" style={{ color: cat.color }} />
        </div>
        <div>
          <p className="font-medium">{cat.name}</p>
          <p className="text-sm text-muted-foreground">
            {cat.is_default ? 'Default' : 'Custom'}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => handleEdit(cat)} data-testid={`edit-cat-${cat.id}`}>
          <Edit className="w-4 h-4" />
        </Button>
        {!cat.is_default && (
          <Button 
            variant="ghost" 
            size="icon" 
            className="text-destructive hover:text-destructive"
            onClick={() => { setCatToDelete(cat); setDeleteDialogOpen(true); }}
            data-testid={`delete-cat-${cat.id}`}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );

  const GroupedCategories = ({ groups, emptyText }) => {
    if (groups.every((group) => group.rows.length === 0)) {
      return <div className="text-center py-8 text-muted-foreground">{emptyText}</div>;
    }

    return (
      <div className="space-y-4">
        {groups.map((group) => (
          <Card key={group.key}>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">{group.main}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {group.rows.map((row) => (
                row.category ? (
                  <div key={row.key} className="ml-2">
                    <CategoryCard cat={row.category} />
                  </div>
                ) : (
                  <div key={row.key} className="ml-2 p-4 rounded-lg bg-secondary/30 border border-dashed text-sm text-muted-foreground">
                    {row.label} (missing)
                  </div>
                )
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6" data-testid="categories-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Categories</h1>
          <p className="text-muted-foreground">Organize your transactions with custom categories</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button data-testid="add-category-btn">
              <Plus className="w-4 h-4 mr-2" />
              Add Category
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{editingCat ? 'Edit Category' : 'Add Category'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  placeholder="Category name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  data-testid="category-name-input"
                />
              </div>

              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={formData.type} onValueChange={(v) => setFormData({ ...formData, type: v })}>
                  <SelectTrigger data-testid="category-type-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">Income</SelectItem>
                    <SelectItem value="expense">Expense</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Icon</Label>
                <Select value={formData.icon} onValueChange={(v) => setFormData({ ...formData, icon: v })}>
                  <SelectTrigger data-testid="category-icon-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ICON_OPTIONS.map((icon) => (
                      <SelectItem key={icon} value={icon}>{icon}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Color</Label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_OPTIONS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`w-8 h-8 rounded-lg transition-transform ${formData.color === color ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-110' : ''}`}
                      style={{ backgroundColor: color }}
                      onClick={() => setFormData({ ...formData, color })}
                    />
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => { setDialogOpen(false); resetForm(); }}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" data-testid="save-category-btn">
                  {editingCat ? 'Update' : 'Create'} Category
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Categories Tabs */}
      <Tabs defaultValue="expense">
        <TabsList>
          <TabsTrigger value="expense" data-testid="expense-categories-tab">
            Expense Categories ({expenseCategories.length})
          </TabsTrigger>
          <TabsTrigger value="income" data-testid="income-categories-tab">
            Income Categories ({incomeCategories.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="expense" className="mt-6">
          {loading ? (
            <Card>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              </CardContent>
            </Card>
          ) : (
            <GroupedCategories groups={expenseGroups} emptyText="No expense categories" />
          )}
        </TabsContent>

        <TabsContent value="income" className="mt-6">
          {loading ? (
            <Card>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              </CardContent>
            </Card>
          ) : (
            <GroupedCategories groups={incomeGroups} emptyText="No income categories" />
          )}
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Category</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Are you sure you want to delete "{catToDelete?.name}"? This action cannot be undone.
          </p>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" className="flex-1" onClick={handleDelete} data-testid="confirm-delete-category-btn">
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
