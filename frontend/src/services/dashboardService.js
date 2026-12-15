import api from './api';

export const getDashboard = async () => {
  const response = await api.get('/dashboard');

  return response.data.data;
};

export const getDashboardAnalytics = async ({
  startDate,
  endDate,
  groupBy = 'day'
}) => {
  const response = await api.get(
    '/dashboard/analytics',
    {
      params: {
        start_date: startDate,
        end_date: endDate,
        group_by: groupBy
      }
    }
  );

  return response.data.data;
};