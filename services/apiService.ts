const API_BASE_URL = '/api';

export const apiCall = async (endpoint: string, options: RequestInit = {}) => {
  const token = localStorage.getItem('tour_token');
  const isSaharaOffline = localStorage.getItem('sahara_offline_sim') === 'true';
  
  const headers: any = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Token ${token}`;
  }

  if (isSaharaOffline) {
    headers['X-Sahara-Offline'] = 'true';
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `API call failed: ${response.statusText}`);
  }

  return response.json();
};

export const authService = {
  login: (credentials: any) => 
    apiCall('/auth/login/', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),
  
  register: (userData: any) => 
    apiCall('/auth/register/', {
      method: 'POST',
      body: JSON.stringify(userData),
    }),

  getGoogleAuthUrl: () => 
    apiCall('/auth/google/url/'),
};

export const aiApiService = {
  analyzeSpending: (data: any) => 
    apiCall('/ai/analyze-spending/', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  parseReceipt: (imageUrl: string) => 
    apiCall('/ai/parse-receipt/', {
      method: 'POST',
      body: JSON.stringify({ imageUrl }),
    }),

  optimizeRoute: (cities: any[]) => 
    apiCall('/ai/optimize-route/', {
      method: 'POST',
      body: JSON.stringify({ cities }),
    }),

  getCityInsights: (cityName: string, lat: number, lng: number) => 
    apiCall('/ai/city-insights/', {
      method: 'POST',
      body: JSON.stringify({ cityName, lat, lng }),
    }),

  fetchCityPlaces: (cityName: string) => 
    apiCall('/ai/city-places/', {
      method: 'POST',
      body: JSON.stringify({ cityName }),
    }),

  fetchCityDetails: (cityName: string) => 
    apiCall('/ai/city-details/', {
      method: 'POST',
      body: JSON.stringify({ cityName }),
    }),

  searchCities: (query: string) => 
    apiCall('/ai/search-cities/', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),

  chat: (prompt: string, context?: string) =>
    apiCall('/ai/chat/', {
      method: 'POST',
      body: JSON.stringify({ prompt, context }),
    }),

  getDashboardStats: () => 
    apiCall('/dashboard/stats/'),
};
