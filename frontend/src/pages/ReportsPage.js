import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency, getMonthStart, getMonthEnd, getYearStart } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { 
  FileText, Download, TrendingUp, TrendingDown, Wallet,
  CalendarDays, BarChart3
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  PieChart, Pie, Cell
} from 'recharts';
import { toast } from 'sonner';

export default function ReportsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState(null);
  const [expenseByCategory, setExpenseByCategory] = useState([]);
  const [monthlyTrend, setMonthlyTrend] = useState([]);
  const [period, setPeriod] = useState('monthly');
  
  const [reportDates, setReportDates] = useState({
    start_date: getMonthStart(),
    end_date: getMonthEnd()
  });

  const currency = user?.currency || 'EGP';

  useEffect(() => {
    loadReportData();
  }, [period]);

  const loadReportData = async () => {
    setLoading(true);
    try {
      const [summaryRes, categoryRes, trendRes] = await Promise.all([
        api.getDashboardSummary(),
        api.getExpenseByCategory(period),
        api.getMonthlyTrend()
      ]);
      setSummary(summaryRes.data);
      setExpenseByCategory(categoryRes.data);
      setMonthlyTrend(trendRes.data);
    } catch (error) {
      toast.error('Failed to load report data');
    }
    setLoading(false);
  };

  const handleDownloadPdf = async () => {
    try {
      toast.loading('Generating PDF...');
      await api.downloadPdfReport(reportDates.start_date, reportDates.end_date);
      toast.dismiss();
      toast.success('PDF downloaded successfully');
    } catch (error) {
      toast.dismiss();
      toast.error('Failed to generate PDF');
    }
  };

  const handleQuickSelect = (type) => {
    const now = new Date();
    let start, end;
    
    switch (type) {
      case 'this_month':
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        break;
      case 'last_month':
        start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        end = new Date(now.getFullYear(), now.getMonth(), 0);
        break;
      case 'this_year':
        start = new Date(now.getFullYear(), 0, 1);
        end = new Date(now.getFullYear(), 11, 31);
        break;
      case 'last_3_months':
        start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        break;
      default:
        return;
    }
    
    setReportDates({
      start_date: start.toISOString().split('T')[0],
      end_date: end.toISOString().split('T')[0]
    });
  };

  const isMonthly = period === 'monthly';
  const income = isMonthly ? summary?.monthly_income : summary?.yearly_income;
  const expense = isMonthly ? summary?.monthly_expense : summary?.yearly_expense;
  const balance = isMonthly ? summary?.monthly_balance : summary?.yearly_balance;

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-card border border-border p-3 rounded-lg shadow-lg">
          <p className="font-medium mb-2">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: {formatCurrency(entry.value, currency)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6" data-testid="reports-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground">Analyze your financial data and export reports</p>
        </div>
      </div>

      {/* Period Toggle */}
      <div className="flex items-center gap-4">
        <Label>View Period:</Label>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[150px]" data-testid="period-select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="monthly">This Month</SelectItem>
            <SelectItem value="yearly">This Year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Income</p>
                <p className="text-2xl font-bold font-mono text-green-500">
                  {formatCurrency(income || 0, currency)}
                </p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-500/30" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Expenses</p>
                <p className="text-2xl font-bold font-mono text-red-500">
                  {formatCurrency(expense || 0, currency)}
                </p>
              </div>
              <TrendingDown className="w-8 h-8 text-red-500/30" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Net Balance</p>
                <p className={`text-2xl font-bold font-mono ${balance >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {formatCurrency(balance || 0, currency)}
                </p>
              </div>
              <Wallet className="w-8 h-8 text-primary/30" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <Tabs defaultValue="trend" className="space-y-6">
        <TabsList>
          <TabsTrigger value="trend" data-testid="trend-tab">
            <BarChart3 className="w-4 h-4 mr-2" />
            Monthly Trend
          </TabsTrigger>
          <TabsTrigger value="breakdown" data-testid="breakdown-tab">
            <CalendarDays className="w-4 h-4 mr-2" />
            Category Breakdown
          </TabsTrigger>
        </TabsList>

        <TabsContent value="trend">
          <Card>
            <CardHeader>
              <CardTitle>Income vs Expenses (Last 12 Months)</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="h-[400px] flex items-center justify-center text-muted-foreground">
                  Loading chart...
                </div>
              ) : (
                <div className="h-[400px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Bar dataKey="income" name="Income" fill="#22c55e" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expense" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="breakdown">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Expense Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                    Loading chart...
                  </div>
                ) : expenseByCategory.length > 0 ? (
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={expenseByCategory}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={2}
                          dataKey="amount"
                          nameKey="category_name"
                        >
                          {expenseByCategory.map((entry, index) => (
                            <Cell key={index} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          formatter={(value) => formatCurrency(value, currency)}
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--card))', 
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '8px'
                          }}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                    No expense data for this period
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Top Expense Categories</CardTitle>
              </CardHeader>
              <CardContent>
                {expenseByCategory.length > 0 ? (
                  <div className="space-y-4">
                    {expenseByCategory.slice(0, 6).map((cat, index) => {
                      const total = expenseByCategory.reduce((sum, c) => sum + c.amount, 0);
                      const percentage = total > 0 ? ((cat.amount / total) * 100).toFixed(1) : 0;
                      return (
                        <div key={index} className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div 
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="text-sm">{cat.category_name}</span>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-medium">{formatCurrency(cat.amount, currency)}</p>
                            <p className="text-xs text-muted-foreground">{percentage}%</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-[200px] flex items-center justify-center text-muted-foreground">
                    No data available
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* PDF Export Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Export Report
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => handleQuickSelect('this_month')} data-testid="quick-this-month">
                This Month
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleQuickSelect('last_month')} data-testid="quick-last-month">
                Last Month
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleQuickSelect('last_3_months')} data-testid="quick-3-months">
                Last 3 Months
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleQuickSelect('this_year')} data-testid="quick-this-year">
                This Year
              </Button>
            </div>
            
            <div className="flex flex-wrap items-end gap-4">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={reportDates.start_date}
                  onChange={(e) => setReportDates({ ...reportDates, start_date: e.target.value })}
                  data-testid="report-start-date"
                />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={reportDates.end_date}
                  onChange={(e) => setReportDates({ ...reportDates, end_date: e.target.value })}
                  data-testid="report-end-date"
                />
              </div>
              <Button onClick={handleDownloadPdf} data-testid="download-pdf-btn">
                <Download className="w-4 h-4 mr-2" />
                Download PDF
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
