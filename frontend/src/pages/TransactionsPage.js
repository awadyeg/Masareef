import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency, formatDate, getToday, getMonthStart, getMonthEnd } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { 
  Plus, Search, Filter, Trash2, Edit, ArrowUpRight, ArrowDownRight,
  CalendarIcon, Loader2
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

const getCurrentMonth = () => format(new Date(), 'yyyy-MM');

const getMonthRange = (monthValue) => {
  const normalizedMonth = /^\d{4}-\d{2}$/.test(monthValue) ? monthValue : getCurrentMonth();
  const [year, month] = normalizedMonth.split('-').map(Number);
  const monthDate = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);

  return {
    startDate: format(monthDate, 'yyyy-MM-dd'),
    endDate: format(monthEnd, 'yyyy-MM-dd'),
    daysInMonth: monthEnd.getDate(),
    label: format(monthDate, 'MMMM yyyy')
  };
};

const toNumeric = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeCategoryName = (value) => {
  return (value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
};

const TRACKER_INCOME_LAYOUT = [
  {
    main: 'Incomes',
    subs: [
      { label: 'Incomes', aliases: ['Incomes'] },
      { label: 'Monthly Salary', aliases: ['Monthly Salary'] },
      { label: 'Bro', aliases: ['Bro'] },
      { label: 'Financial help from family', aliases: ['Financial help from family'] },
      { label: 'Withdrawals from savings', aliases: ['Withdrawals from savings'] },
      { label: 'Other', aliases: ['Other'] }
    ]
  }
];

const TRACKER_EXPENSE_LAYOUT = [
  {
    main: 'Rental',
    subs: [
      { label: 'Rent & Water bill', aliases: ['Rent & Water bill', 'Rental'] },
      { label: 'Gas Bill', aliases: ['Gas Bill'] },
      { label: 'Electricity Bill', aliases: ['Electricity Bill'] }
    ]
  },
  {
    main: 'Telecom, Internet & Subscriptions',
    subs: [
      { label: "Awady's Telecome Bills", aliases: ["Awady's Telecome Bills", "Awady's Telecom Bills"] },
      { label: "Mai's Telecome Bills", aliases: ["Mai's Telecome Bills", "Mai's Telecom Bills"] },
      { label: 'Home Internet', aliases: ['Home Internet', 'Telecom & Internet'] },
      { label: 'App Subscriptions', aliases: ['App Subscriptions', 'Subscriptions'] }
    ]
  },
  {
    main: 'Grocceries & Pharma',
    subs: [
      { label: 'Grocceries', aliases: ['Grocceries', 'Groceries'] },
      { label: 'Vegs & Fruits', aliases: ['Vegs & Fruits', 'Vegetables & Fruits'] },
      { label: 'Meat', aliases: ['Meat'] },
      { label: 'Pharma & Self Care', aliases: ['Pharma & Self Care', 'Pharma & Health'] },
      { label: 'Other', aliases: ['Other'] }
    ]
  },
  {
    main: 'Transportation & Family Expenses',
    subs: [
      { label: 'Travel', aliases: ['Travel', 'Transportation'] },
      { label: 'Internal', aliases: ['Internal'] },
      { label: 'Sadat Family', aliases: ['Sadat Family'] },
      { label: 'Alex Family', aliases: ['Alex Family', 'Family Expenses'] }
    ]
  },
  {
    main: 'Pocket Money & Going out',
    subs: [
      { label: "Awady's Pocket Money", aliases: ["Awady's Pocket Money"] },
      { label: "Mai's Pocket Money", aliases: ["Mai's Pocket Money"] },
      { label: 'Hanging Out', aliases: ['Hanging Out', 'Going Out', 'Pocket Money'] }
    ]
  },
  {
    main: 'Other expenses',
    subs: [
      { label: 'GYM', aliases: ['GYM', 'Gym'] },
      { label: 'Online Orders (Amazin, Shein,..)', aliases: ['Online Orders (Amazin, Shein,..)', 'Online Shopping'] },
      { label: 'Other', aliases: ['Other Expenses', 'Other'] },
      { label: 'Untracked', aliases: ['Untracked'] }
    ]
  }
];

const pickCategoryForAliases = (aliases, categoriesByNormalizedName, usedCategoryIds) => {
  for (const alias of aliases) {
    const normalizedAlias = normalizeCategoryName(alias);
    const candidates = categoriesByNormalizedName.get(normalizedAlias) || [];
    const available = candidates.find((category) => !usedCategoryIds.has(category.id));
    if (available) return available;
  }
  return null;
};

const buildGroupedRows = (layout, categoryPool, ungroupedMainLabel = null) => {
  const byNormalizedName = new Map();
  categoryPool.forEach((category) => {
    const normalized = normalizeCategoryName(category.name);
    const existing = byNormalizedName.get(normalized) || [];
    existing.push(category);
    byNormalizedName.set(normalized, existing);
  });

  const usedCategoryIds = new Set();
  const groups = layout
    .filter((group) => group.subs.length > 0)
    .map((group, groupIndex) => {
      const rows = group.subs.map((sub, subIndex) => {
        const aliases = [sub.label, ...(sub.aliases || [])];
        const matchedCategory = pickCategoryForAliases(aliases, byNormalizedName, usedCategoryIds);
        if (matchedCategory) usedCategoryIds.add(matchedCategory.id);

        return {
          key: `${group.main}-${groupIndex}-${subIndex}`,
          label: sub.label,
          category: matchedCategory,
          isMissing: !matchedCategory
        };
      });

      return {
        key: `group-${group.main}-${groupIndex}`,
        mainLabel: group.main,
        rows
      };
    });

  if (ungroupedMainLabel) {
    const ungroupedRows = categoryPool
      .filter((category) => !usedCategoryIds.has(category.id))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((category) => ({
        key: `ungrouped-${category.id}`,
        label: category.name,
        category,
        isMissing: false
      }));

    if (ungroupedRows.length > 0) {
      groups.push({
        key: `group-ungrouped-${ungroupedMainLabel}`,
        mainLabel: ungroupedMainLabel,
        rows: ungroupedRows
      });
    }
  }

  return groups;
};

export default function TransactionsPage() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [txToDelete, setTxToDelete] = useState(null);
  const [activeTransactionsTab, setActiveTransactionsTab] = useState('daily-tracker');

  // Daily tracker state
  const [trackerMonth, setTrackerMonth] = useState(getCurrentMonth());
  const [trackerTransactions, setTrackerTransactions] = useState([]);
  const [trackerValues, setTrackerValues] = useState({});
  const [trackerLoading, setTrackerLoading] = useState(false);
  const [savingCell, setSavingCell] = useState('');
  const [trackerForecasts, setTrackerForecasts] = useState({});
  const [descriptionDialogOpen, setDescriptionDialogOpen] = useState(false);
  const [descriptionCell, setDescriptionCell] = useState(null);
  const [descriptionDraft, setDescriptionDraft] = useState('');
  const [trackerDraftDescriptions, setTrackerDraftDescriptions] = useState({});

  // Filters
  const [filters, setFilters] = useState({
    type: 'all',
    category_id: '',
    start_date: getMonthStart(),
    end_date: getMonthEnd(),
    search: ''
  });

  // Form state
  const [formData, setFormData] = useState({
    amount: '',
    type: 'expense',
    category_id: '',
    description: '',
    date: getToday(),
    notes: ''
  });

  const currency = user?.currency || 'EGP';

  const loadData = useCallback(async () => {
    try {
      const [txRes, catRes] = await Promise.all([
        api.getTransactions({
          type: filters.type !== 'all' ? filters.type : undefined,
          category_id: filters.category_id || undefined,
          start_date: filters.start_date,
          end_date: filters.end_date
        }),
        api.getCategories()
      ]);
      setTransactions(txRes.data);
      setCategories(catRes.data);
    } catch (error) {
      toast.error('Failed to load transactions');
    }
    setLoading(false);
  }, [filters.type, filters.category_id, filters.start_date, filters.end_date]);

  const loadTrackerData = useCallback(async () => {
    setTrackerLoading(true);
    try {
      const { startDate, endDate } = getMonthRange(trackerMonth);
      const txRes = await api.getTransactions({
        start_date: startDate,
        end_date: endDate
      });

      const nextValues = {};
      txRes.data.forEach((tx) => {
        const cellKey = `${tx.category_id}|${tx.date}`;
        const current = toNumeric(nextValues[cellKey]);
        nextValues[cellKey] = (current + tx.amount).toString();
      });

      setTrackerTransactions(txRes.data);
      setTrackerValues(nextValues);
    } catch (error) {
      toast.error('Failed to load daily tracker');
    } finally {
      setTrackerLoading(false);
    }
  }, [trackerMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    loadTrackerData();
  }, [loadTrackerData]);

  const trackerForecastStorageKey = useMemo(
    () => `fintrack_tracker_forecasts_${user?.id || 'guest'}_${trackerMonth}`,
    [user?.id, trackerMonth]
  );

  useEffect(() => {
    try {
      const stored = localStorage.getItem(trackerForecastStorageKey);
      setTrackerForecasts(stored ? JSON.parse(stored) : {});
    } catch {
      setTrackerForecasts({});
    }
  }, [trackerForecastStorageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(trackerForecastStorageKey, JSON.stringify(trackerForecasts));
    } catch {
      // Ignore storage errors.
    }
  }, [trackerForecastStorageKey, trackerForecasts]);

  const filteredTransactions = transactions.filter(tx => {
    if (!filters.search) return true;
    const searchLower = filters.search.toLowerCase();
    return (
      tx.description?.toLowerCase().includes(searchLower) ||
      tx.category_name?.toLowerCase().includes(searchLower)
    );
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingTx) {
        await api.updateTransaction(editingTx.id, formData);
        toast.success('Transaction updated');
      } else {
        await api.createTransaction(formData);
        toast.success('Transaction added');
      }
      setDialogOpen(false);
      resetForm();
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save transaction');
    }
  };

  const handleEdit = (tx) => {
    setEditingTx(tx);
    setFormData({
      amount: tx.amount.toString(),
      type: tx.type,
      category_id: tx.category_id,
      description: tx.description,
      date: tx.date,
      notes: tx.notes
    });
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!txToDelete) return;
    try {
      await api.deleteTransaction(txToDelete.id);
      toast.success('Transaction deleted');
      setDeleteDialogOpen(false);
      setTxToDelete(null);
      loadData();
    } catch (error) {
      toast.error('Failed to delete transaction');
    }
  };

  const resetForm = () => {
    setEditingTx(null);
    setFormData({
      amount: '',
      type: 'expense',
      category_id: '',
      description: '',
      date: getToday(),
      notes: ''
    });
  };

  const incomeCategories = categories.filter(c => c.type === 'income');
  const expenseCategories = categories.filter(c => c.type === 'expense');
  const relevantCategories = formData.type === 'income' ? incomeCategories : expenseCategories;

  const totalIncome = filteredTransactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = filteredTransactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const trackerMeta = useMemo(() => getMonthRange(trackerMonth), [trackerMonth]);
  const trackerDays = useMemo(
    () => Array.from({ length: trackerMeta.daysInMonth }, (_, index) => index + 1),
    [trackerMeta.daysInMonth]
  );
  const trackerMonthNumber = useMemo(
    () => Number((trackerMonth || '').split('-')[1] || '1'),
    [trackerMonth]
  );
  const trackerIncomeCategories = useMemo(
    () => categories.filter((category) => category.type === 'income'),
    [categories]
  );
  const trackerExpenseCategories = useMemo(
    () => categories.filter((category) => category.type === 'expense'),
    [categories]
  );
  const trackerGroupedRows = useMemo(() => {
    const incomeGroups = buildGroupedRows(
      TRACKER_INCOME_LAYOUT,
      trackerIncomeCategories,
      'Other Income / Ungrouped'
    );
    const expenseGroups = buildGroupedRows(
      TRACKER_EXPENSE_LAYOUT,
      trackerExpenseCategories,
      'Other / Ungrouped'
    );

    return [...incomeGroups, ...expenseGroups];
  }, [trackerIncomeCategories, trackerExpenseCategories]);
  const trackerVisibleCategoryIds = useMemo(() => {
    return trackerGroupedRows.flatMap((group) =>
      group.rows.filter((row) => row.category).map((row) => row.category.id)
    );
  }, [trackerGroupedRows]);

  const trackerTransactionsByCell = useMemo(() => {
    const grouped = {};
    trackerTransactions.forEach((tx) => {
      const cellKey = `${tx.category_id}|${tx.date}`;
      if (!grouped[cellKey]) grouped[cellKey] = [];
      grouped[cellKey].push(tx);
    });
    return grouped;
  }, [trackerTransactions]);

  const getTrackerDate = (day) => `${trackerMonth}-${String(day).padStart(2, '0')}`;
  const today = getToday();
  const getCellKey = (categoryId, date) => `${categoryId}|${date}`;
  const getForecastKey = (rowKey) => rowKey;
  const getForecastRaw = (rowKey) => trackerForecasts[getForecastKey(rowKey)] ?? '';
  const hasForecast = (rowKey) => String(getForecastRaw(rowKey)).trim() !== '';
  const getForecastValue = (rowKey) => toNumeric(getForecastRaw(rowKey));
  const getDiffValue = (rowKey, total) => getForecastValue(rowKey) - total;
  const isExceeded = (rowKey, total) => hasForecast(rowKey) && total > getForecastValue(rowKey);

  const getCellDescription = (categoryId, date) => {
    const cellKey = getCellKey(categoryId, date);
    const existingTxs = trackerTransactionsByCell[cellKey] || [];
    if (existingTxs.length > 0) {
      return (existingTxs[0].description || '').trim();
    }
    return (trackerDraftDescriptions[cellKey] || '').trim();
  };

  const trackerCategoryTotals = useMemo(() => {
    const totals = {};
    trackerVisibleCategoryIds.forEach((categoryId) => {
      let total = 0;
      trackerDays.forEach((day) => {
        const date = `${trackerMonth}-${String(day).padStart(2, '0')}`;
        total += toNumeric(trackerValues[`${categoryId}|${date}`]);
      });
      totals[categoryId] = total;
    });
    return totals;
  }, [trackerVisibleCategoryIds, trackerDays, trackerValues, trackerMonth]);

  const trackerGroupTotals = useMemo(() => {
    const totals = {};
    trackerGroupedRows.forEach((group) => {
      const categoryIds = group.rows
        .filter((row) => row.category)
        .map((row) => row.category.id);
      const byDate = {};
      let monthlyTotal = 0;

      trackerDays.forEach((day) => {
        const date = `${trackerMonth}-${String(day).padStart(2, '0')}`;
        const dayTotal = categoryIds.reduce((sum, categoryId) => {
          return sum + toNumeric(trackerValues[`${categoryId}|${date}`]);
        }, 0);
        byDate[date] = dayTotal;
        monthlyTotal += dayTotal;
      });

      totals[group.key] = {
        byDate,
        monthlyTotal
      };
    });

    return totals;
  }, [trackerGroupedRows, trackerDays, trackerValues, trackerMonth]);

  const trackerDailyTotals = useMemo(() => {
    const totals = {};
    trackerDays.forEach((day) => {
      const date = `${trackerMonth}-${String(day).padStart(2, '0')}`;
      totals[date] = trackerVisibleCategoryIds.reduce((sum, categoryId) => {
        return sum + toNumeric(trackerValues[`${categoryId}|${date}`]);
      }, 0);
    });
    return totals;
  }, [trackerDays, trackerVisibleCategoryIds, trackerValues, trackerMonth]);

  const trackerMonthTotal = useMemo(() => {
    return Object.values(trackerDailyTotals).reduce((sum, amount) => sum + amount, 0);
  }, [trackerDailyTotals]);

  const handleTrackerValueChange = (categoryId, date, value) => {
    const cellKey = getCellKey(categoryId, date);
    setTrackerValues((prev) => ({
      ...prev,
      [cellKey]: value
    }));
  };

  const handleForecastChange = (rowKey, value) => {
    setTrackerForecasts((prev) => ({
      ...prev,
      [getForecastKey(rowKey)]: value
    }));
  };

  const normalizeForecastValue = (rowKey) => {
    const raw = String(getForecastRaw(rowKey)).trim();
    if (!raw) return;
    const parsed = Number(raw);
    setTrackerForecasts((prev) => ({
      ...prev,
      [getForecastKey(rowKey)]: Number.isFinite(parsed) && parsed >= 0 ? parsed.toString() : ''
    }));
  };

  const syncHistoryAfterTrackerSave = async () => {
    try {
      await loadData();
    } catch (error) {
      // History refresh failure should not block tracker interactions.
    }
  };

  const saveTrackerCell = async (category, date) => {
    const cellKey = getCellKey(category.id, date);
    const rawAmount = trackerValues[cellKey] ?? '';
    const nextAmount = rawAmount === '' ? 0 : Number(rawAmount);
    const existingTxs = trackerTransactionsByCell[cellKey] || [];
    const existingTotal = existingTxs.reduce((sum, tx) => sum + tx.amount, 0);

    if (!Number.isFinite(nextAmount) || nextAmount < 0) {
      toast.error('Please enter a valid positive amount');
      setTrackerValues((prev) => ({
        ...prev,
        [cellKey]: existingTotal > 0 ? existingTotal.toString() : ''
      }));
      return;
    }

    if (Math.abs(nextAmount - existingTotal) < 0.0001) return;

    setSavingCell(cellKey);
    try {
      if (nextAmount <= 0) {
        await Promise.all(existingTxs.map((tx) => api.deleteTransaction(tx.id)));
        setTrackerTransactions((prev) =>
          prev.filter((tx) => !(tx.category_id === category.id && tx.date === date))
        );
        setTrackerValues((prev) => ({ ...prev, [cellKey]: '' }));
      } else if (existingTxs.length === 0) {
        const savedDescription = (trackerDraftDescriptions[cellKey] || '').trim();
        const payload = {
          amount: nextAmount,
          type: category.type,
          category_id: category.id,
          description: savedDescription || category.name,
          date,
          notes: 'Added from Daily Tracker'
        };
        const created = await api.createTransaction(payload);
        setTrackerTransactions((prev) => [...prev, created.data]);
        setTrackerValues((prev) => ({ ...prev, [cellKey]: nextAmount.toString() }));
      } else {
        const [firstTx, ...remainingTxs] = existingTxs;
        const updated = await api.updateTransaction(firstTx.id, {
          amount: nextAmount,
          category_id: category.id,
          type: category.type,
          date,
          description: firstTx.description || category.name,
          notes: firstTx.notes || ''
        });

        if (remainingTxs.length > 0) {
          await Promise.all(remainingTxs.map((tx) => api.deleteTransaction(tx.id)));
        }

        setTrackerTransactions((prev) => {
          const removedExtra = prev.filter(
            (tx) => !remainingTxs.some((extra) => extra.id === tx.id)
          );
          return removedExtra.map((tx) => (tx.id === firstTx.id ? updated.data : tx));
        });
        setTrackerValues((prev) => ({ ...prev, [cellKey]: nextAmount.toString() }));
      }

      syncHistoryAfterTrackerSave();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save tracker cell');
      setTrackerValues((prev) => ({
        ...prev,
        [cellKey]: existingTotal > 0 ? existingTotal.toString() : ''
      }));
    } finally {
      setSavingCell('');
    }
  };

  const openDescriptionEditor = (category, date) => {
    setDescriptionCell({ category, date });
    setDescriptionDraft(getCellDescription(category.id, date));
    setDescriptionDialogOpen(true);
  };

  const saveCellDescription = async () => {
    if (!descriptionCell) return;
    const { category, date } = descriptionCell;
    const cellKey = getCellKey(category.id, date);
    const existingTxs = trackerTransactionsByCell[cellKey] || [];
    const nextDescription = descriptionDraft.trim();

    try {
      if (existingTxs.length > 0) {
        const updates = await Promise.all(
          existingTxs.map((tx) =>
            api.updateTransaction(tx.id, {
              description: nextDescription
            })
          )
        );

        const byId = new Map(updates.map((res) => [res.data.id, res.data]));
        setTrackerTransactions((prev) =>
          prev.map((tx) => (byId.has(tx.id) ? byId.get(tx.id) : tx))
        );
      } else {
        setTrackerDraftDescriptions((prev) => ({
          ...prev,
          [cellKey]: nextDescription
        }));
      }

      setDescriptionDialogOpen(false);
      setDescriptionCell(null);
      syncHistoryAfterTrackerSave();
      toast.success('Description saved');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save description');
    }
  };

  return (
    <div className="space-y-6" data-testid="transactions-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
          <p className="text-muted-foreground">Manage your income and expenses</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button data-testid="add-transaction-btn">
              <Plus className="w-4 h-4 mr-2" />
              Add Transaction
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{editingTx ? 'Edit Transaction' : 'Add Transaction'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <Tabs value={formData.type} onValueChange={(v) => setFormData({ ...formData, type: v, category_id: '' })}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="expense" data-testid="type-expense-tab">Expense</TabsTrigger>
                  <TabsTrigger value="income" data-testid="type-income-tab">Income</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="space-y-2">
                <Label>Amount ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  required
                  data-testid="amount-input"
                />
              </div>

              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={formData.category_id} onValueChange={(v) => setFormData({ ...formData, category_id: v })}>
                  <SelectTrigger data-testid="category-select">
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
                  placeholder="Enter description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  data-testid="description-input"
                />
              </div>

              <div className="space-y-2">
                <Label>Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start text-left font-normal" data-testid="date-picker-btn">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.date ? format(new Date(formData.date), 'PPP') : 'Pick a date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={formData.date ? new Date(formData.date) : undefined}
                      onSelect={(date) => setFormData({ ...formData, date: date ? format(date, 'yyyy-MM-dd') : '' })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <Label>Notes (optional)</Label>
                <Input
                  placeholder="Additional notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  data-testid="notes-input"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => { setDialogOpen(false); resetForm(); }}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" data-testid="save-transaction-btn">
                  {editingTx ? 'Update' : 'Add'} Transaction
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
              <p className="text-sm text-muted-foreground">Total Income</p>
              <p className="text-xl font-bold font-mono text-green-500">{formatCurrency(totalIncome, currency)}</p>
            </div>
            <ArrowUpRight className="w-8 h-8 text-green-500/30" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Expenses</p>
              <p className="text-xl font-bold font-mono text-red-500">{formatCurrency(totalExpense, currency)}</p>
            </div>
            <ArrowDownRight className="w-8 h-8 text-red-500/30" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Net Balance</p>
              <p className={`text-xl font-bold font-mono ${totalIncome - totalExpense >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {formatCurrency(totalIncome - totalExpense, currency)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search transactions..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                className="flex-1"
                data-testid="search-input"
              />
            </div>
            
            <Select value={filters.type} onValueChange={(v) => setFilters({ ...filters, type: v })}>
              <SelectTrigger className="w-[140px]" data-testid="filter-type-select">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="income">Income</SelectItem>
                <SelectItem value="expense">Expense</SelectItem>
              </SelectContent>
            </Select>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-[180px]" data-testid="date-range-btn">
                  <CalendarIcon className="w-4 h-4 mr-2" />
                  {filters.start_date ? format(new Date(filters.start_date), 'MMM d') : 'Start'} - {filters.end_date ? format(new Date(filters.end_date), 'MMM d') : 'End'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-4" align="end">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Start Date</Label>
                    <Input
                      type="date"
                      value={filters.start_date}
                      onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Date</Label>
                    <Input
                      type="date"
                      value={filters.end_date}
                      onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
                    />
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTransactionsTab} onValueChange={setActiveTransactionsTab} className="space-y-4">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="daily-tracker" data-testid="daily-tracker-tab-trigger">Daily Tracker</TabsTrigger>
          <TabsTrigger value="history" data-testid="history-tab-trigger">Transaction History</TabsTrigger>
        </TabsList>

        {activeTransactionsTab === 'history' ? (
          <Card>
            <CardHeader>
              <CardTitle>Transaction History</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              ) : filteredTransactions.length > 0 ? (
                <div className="space-y-2">
                  {filteredTransactions.map((tx) => (
                    <div 
                      key={tx.id} 
                      className="flex items-center justify-between p-4 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors"
                      data-testid={`transaction-item-${tx.id}`}
                    >
                      <div className="flex items-center gap-4">
                        <div 
                          className="w-10 h-10 rounded-lg flex items-center justify-center"
                          style={{ backgroundColor: `${tx.category_color}20` }}
                        >
                          {tx.type === 'income' ? (
                            <ArrowUpRight className="w-5 h-5 text-green-500" />
                          ) : (
                            <ArrowDownRight className="w-5 h-5 text-red-500" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium">{tx.description || tx.category_name}</p>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>{tx.category_name}</span>
                            <span>•</span>
                            <span>{formatDate(tx.date)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <p className={`font-mono font-semibold ${tx.type === 'income' ? 'text-green-500' : 'text-red-500'}`}>
                          {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount, currency)}
                        </p>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(tx)} data-testid={`edit-tx-${tx.id}`}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-destructive hover:text-destructive"
                            onClick={() => { setTxToDelete(tx); setDeleteDialogOpen(true); }}
                            data-testid={`delete-tx-${tx.id}`}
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
                  <p>No transactions found</p>
                  <p className="text-sm mt-1">Try adjusting your filters or add a new transaction</p>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <CardTitle>Daily Category Tracker</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Enter category amounts by day. Rows are categories, columns are days.
                  </p>
                </div>
                <div className="w-full sm:w-[210px]">
                  <Label htmlFor="tracker-month">Month</Label>
                  <Input
                    id="tracker-month"
                    type="month"
                    value={trackerMonth}
                    onChange={(e) => setTrackerMonth(e.target.value || getCurrentMonth())}
                    data-testid="tracker-month-input"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {trackerLoading ? (
                <div className="flex items-center justify-center py-16 text-muted-foreground">
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Loading {trackerMeta.label}...
                </div>
              ) : (
                <div className="overflow-auto rounded-lg border">
                  <table className="w-full min-w-[1400px] border-collapse">
                    <thead>
                      <tr className="bg-secondary/50 border-b">
                        <th className="sticky left-0 z-20 bg-secondary px-3 py-2 text-left font-semibold min-w-[230px]">
                          Income / Expenses ({trackerMeta.label})
                        </th>
                        {trackerDays.map((day) => {
                          const date = getTrackerDate(day);
                          const isToday = date === today;
                          return (
                            <th
                              key={date}
                              className={`px-2 py-2 text-center font-semibold min-w-[90px] ${isToday ? 'bg-yellow-300/60' : ''}`}
                            >
                              {trackerMonthNumber}/{day}
                            </th>
                          );
                        })}
                        <th className="px-3 py-2 text-right font-semibold min-w-[140px]">Monthly Total</th>
                        <th className="px-3 py-2 text-right font-semibold min-w-[150px]">Monthly Forecast</th>
                        <th className="px-3 py-2 text-right font-semibold min-w-[140px]">Remaining</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className={`border-b ${isExceeded('overall', trackerMonthTotal) ? 'bg-red-100/40' : 'bg-secondary/20'}`}>
                        <td className={`sticky left-0 z-10 px-3 py-2 font-semibold ${isExceeded('overall', trackerMonthTotal) ? 'bg-red-100' : 'bg-secondary'}`}>
                          Total / Day
                        </td>
                        {trackerDays.map((day) => {
                          const date = getTrackerDate(day);
                          const isToday = date === today;
                          return (
                            <td
                              key={`daily-total-${date}`}
                              className={`px-2 py-2 text-center font-semibold font-mono ${isToday ? 'bg-yellow-300/40' : ''}`}
                            >
                              {trackerDailyTotals[date] > 0 ? trackerDailyTotals[date].toLocaleString() : 0}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-right font-semibold font-mono text-primary">
                          {formatCurrency(trackerMonthTotal, currency)}
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={getForecastRaw('overall')}
                            onChange={(e) => handleForecastChange('overall', e.target.value)}
                            onBlur={() => normalizeForecastValue('overall')}
                            className="h-8 text-right font-mono text-xs [appearance:textfield]"
                            placeholder="-"
                            data-testid="daily-tracker-forecast-overall"
                          />
                        </td>
                        <td className={`px-3 py-2 text-right font-mono font-semibold ${isExceeded('overall', trackerMonthTotal) ? 'text-red-600' : 'text-muted-foreground'}`}>
                          {hasForecast('overall') ? formatCurrency(getDiffValue('overall', trackerMonthTotal), currency) : '-'}
                        </td>
                      </tr>

                      {trackerGroupedRows.map((group) => (
                        <React.Fragment key={group.key}>
                          <tr className={`border-b ${isExceeded(`group:${group.key}`, trackerGroupTotals[group.key]?.monthlyTotal || 0) ? 'bg-red-100/40' : 'bg-secondary/20'}`}>
                            <td className={`sticky left-0 z-10 px-3 py-2 font-bold text-foreground ${isExceeded(`group:${group.key}`, trackerGroupTotals[group.key]?.monthlyTotal || 0) ? 'bg-red-100' : 'bg-secondary'}`}>
                              {group.mainLabel}
                            </td>
                            {trackerDays.map((day) => {
                              const date = getTrackerDate(day);
                              const isToday = date === today;
                              const groupAmount = trackerGroupTotals[group.key]?.byDate?.[date] || 0;
                              return (
                                <td
                                  key={`${group.key}-total-${date}`}
                                  className={`px-2 py-2 text-center font-semibold font-mono ${isToday ? 'bg-yellow-300/20' : ''}`}
                                >
                                  {groupAmount > 0 ? groupAmount.toLocaleString() : 0}
                                </td>
                              );
                            })}
                            <td className="px-3 py-2 text-right font-mono font-bold text-foreground">
                              {formatCurrency(trackerGroupTotals[group.key]?.monthlyTotal || 0, currency)}
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={getForecastRaw(`group:${group.key}`)}
                                onChange={(e) => handleForecastChange(`group:${group.key}`, e.target.value)}
                                onBlur={() => normalizeForecastValue(`group:${group.key}`)}
                                className="h-8 text-right font-mono text-xs [appearance:textfield]"
                                placeholder="-"
                                data-testid={`daily-tracker-forecast-group-${group.key}`}
                              />
                            </td>
                            <td className={`px-3 py-2 text-right font-mono font-semibold ${isExceeded(`group:${group.key}`, trackerGroupTotals[group.key]?.monthlyTotal || 0) ? 'text-red-600' : 'text-muted-foreground'}`}>
                              {hasForecast(`group:${group.key}`)
                                ? formatCurrency(getDiffValue(`group:${group.key}`, trackerGroupTotals[group.key]?.monthlyTotal || 0), currency)
                                : '-'}
                            </td>
                          </tr>

                          {group.rows.filter((row) => row.category).map((row) => (
                            <tr
                              key={row.key}
                              className={`border-b last:border-b-0 ${isExceeded(`cat:${row.category.id}`, trackerCategoryTotals[row.category.id] || 0) ? 'bg-red-50/60' : ''}`}
                            >
                              <td className={`sticky left-0 z-10 px-3 py-2 ${isExceeded(`cat:${row.category.id}`, trackerCategoryTotals[row.category.id] || 0) ? 'bg-red-50' : 'bg-background'}`}>
                                <div className="flex items-center gap-2">
                                  <span className="ml-4 font-medium">{row.label}</span>
                                </div>
                              </td>
                              {trackerDays.map((day) => {
                                const date = getTrackerDate(day);
                                const isToday = date === today;
                                const cellKey = `${row.category.id}|${date}`;
                                const hasDescription = getCellDescription(row.category.id, date).length > 0;
                                return (
                                  <td key={cellKey} className={`px-2 py-1 ${isToday ? 'bg-yellow-300/20' : ''}`}>
                                    <div className="flex items-center gap-1">
                                      <Input
                                        type="text"
                                        inputMode="decimal"
                                        value={trackerValues[cellKey] ?? ''}
                                        onChange={(e) => handleTrackerValueChange(row.category.id, date, e.target.value)}
                                        onBlur={() => saveTrackerCell(row.category, date)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            e.currentTarget.blur();
                                          }
                                        }}
                                        className="h-8 text-center font-mono text-xs [appearance:textfield]"
                                        placeholder="-"
                                        disabled={savingCell === cellKey}
                                        data-testid={`daily-tracker-cell-${row.category.id}-${date}`}
                                      />
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className={`h-8 w-8 ${hasDescription ? 'text-primary' : 'text-muted-foreground'}`}
                                        onClick={() => openDescriptionEditor(row.category, date)}
                                        data-testid={`daily-tracker-description-${row.category.id}-${date}`}
                                        title="Edit description"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </Button>
                                    </div>
                                  </td>
                                );
                              })}
                              <td className="px-3 py-2 text-right font-mono font-semibold">
                                {formatCurrency(trackerCategoryTotals[row.category.id] || 0, currency)}
                              </td>
                              <td className="px-3 py-2">
                                <Input
                                  type="text"
                                  inputMode="decimal"
                                  value={getForecastRaw(`cat:${row.category.id}`)}
                                  onChange={(e) => handleForecastChange(`cat:${row.category.id}`, e.target.value)}
                                  onBlur={() => normalizeForecastValue(`cat:${row.category.id}`)}
                                  className="h-8 text-right font-mono text-xs [appearance:textfield]"
                                  placeholder="-"
                                  data-testid={`daily-tracker-forecast-cat-${row.category.id}`}
                                />
                              </td>
                              <td className={`px-3 py-2 text-right font-mono font-semibold ${isExceeded(`cat:${row.category.id}`, trackerCategoryTotals[row.category.id] || 0) ? 'text-red-600' : 'text-muted-foreground'}`}>
                                {hasForecast(`cat:${row.category.id}`)
                                  ? formatCurrency(getDiffValue(`cat:${row.category.id}`, trackerCategoryTotals[row.category.id] || 0), currency)
                                  : '-'}
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </Tabs>

      <Dialog open={descriptionDialogOpen} onOpenChange={setDescriptionDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cell Description</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">
              {descriptionCell ? `${descriptionCell.category.name} • ${formatDate(descriptionCell.date)}` : ''}
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={descriptionDraft}
                onChange={(e) => setDescriptionDraft(e.target.value)}
                placeholder="Add description for this category/day"
                data-testid="daily-tracker-description-input"
              />
            </div>
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setDescriptionDialogOpen(false);
                  setDescriptionCell(null);
                }}
              >
                Cancel
              </Button>
              <Button type="button" className="flex-1" onClick={saveCellDescription} data-testid="save-daily-description-btn">
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Transaction</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Are you sure you want to delete this transaction? This action cannot be undone.
          </p>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" className="flex-1" onClick={handleDelete} data-testid="confirm-delete-btn">
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
