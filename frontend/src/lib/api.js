import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const getAuthHeader = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const api = {
  // Categories
  getCategories: () => axios.get(`${API}/categories`, { headers: getAuthHeader() }),
  createCategory: (data) => axios.post(`${API}/categories`, data, { headers: getAuthHeader() }),
  updateCategory: (id, data) => axios.put(`${API}/categories/${id}`, data, { headers: getAuthHeader() }),
  deleteCategory: (id) => axios.delete(`${API}/categories/${id}`, { headers: getAuthHeader() }),

  // Transactions
  getTransactions: (params) => axios.get(`${API}/transactions`, { params, headers: getAuthHeader() }),
  createTransaction: (data) => axios.post(`${API}/transactions`, data, { headers: getAuthHeader() }),
  updateTransaction: (id, data) => axios.put(`${API}/transactions/${id}`, data, { headers: getAuthHeader() }),
  deleteTransaction: (id) => axios.delete(`${API}/transactions/${id}`, { headers: getAuthHeader() }),

  // Budgets
  getBudgets: () => axios.get(`${API}/budgets`, { headers: getAuthHeader() }),
  createBudget: (data) => axios.post(`${API}/budgets`, data, { headers: getAuthHeader() }),
  updateBudget: (id, data) => axios.put(`${API}/budgets/${id}`, data, { headers: getAuthHeader() }),
  deleteBudget: (id) => axios.delete(`${API}/budgets/${id}`, { headers: getAuthHeader() }),

  // Recurring
  getRecurring: () => axios.get(`${API}/recurring`, { headers: getAuthHeader() }),
  createRecurring: (data) => axios.post(`${API}/recurring`, data, { headers: getAuthHeader() }),
  updateRecurring: (id, data) => axios.put(`${API}/recurring/${id}`, data, { headers: getAuthHeader() }),
  deleteRecurring: (id) => axios.delete(`${API}/recurring/${id}`, { headers: getAuthHeader() }),
  applyRecurring: (id) => axios.post(`${API}/recurring/${id}/apply`, {}, { headers: getAuthHeader() }),

  // Dashboard
  getDashboardSummary: () => axios.get(`${API}/dashboard/summary`, { headers: getAuthHeader() }),
  getExpenseByCategory: (period) => axios.get(`${API}/dashboard/expense-by-category`, { params: { period }, headers: getAuthHeader() }),
  getMonthlyTrend: () => axios.get(`${API}/dashboard/monthly-trend`, { headers: getAuthHeader() }),
  getRecentTransactions: (limit) => axios.get(`${API}/dashboard/recent-transactions`, { params: { limit }, headers: getAuthHeader() }),

  // Reports
  downloadPdfReport: async (startDate, endDate) => {
    const response = await axios.get(`${API}/reports/pdf`, {
      params: { start_date: startDate, end_date: endDate },
      headers: getAuthHeader(),
      responseType: 'blob'
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `report_${startDate}_to_${endDate}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
};
