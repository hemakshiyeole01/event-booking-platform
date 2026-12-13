import axios, { isAxiosError } from 'axios';
import type {
  AuthResponse,
  Booking,
  EventFilters,
  EventInput,
  EventItem,
  EventStats,
  User,
} from '../types';

const TOKEN_KEY = 'arthaus_token';
export const AUTH_EXPIRED_EVENT = 'arthaus:auth-expired';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api',
});

// Attach the JWT to every request
http.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// A 401 while logged in means the token expired: tell the auth context to log out
http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (isAxiosError(error) && error.response?.status === 401 && tokenStore.get()) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  },
);

// Turns any API failure into a message that is safe to show to the user
export function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: string; details?: { message: string }[] }
      | undefined;
    if (data?.details?.length) return data.details.map((detail) => detail.message).join('. ');
    if (data?.error) return data.error;
    if (!error.response) return 'Cannot reach the server. Is the backend running?';
  }
  return 'Something went wrong. Please try again.';
}

export const isNotFoundError = (error: unknown) =>
  isAxiosError(error) && error.response?.status === 404;

export const authApi = {
  register: (input: { name: string; email: string; password: string }) =>
    http.post<AuthResponse>('/auth/register', input).then((res) => res.data),
  login: (input: { email: string; password: string }) =>
    http.post<AuthResponse>('/auth/login', input).then((res) => res.data),
  me: () => http.get<{ user: User }>('/auth/me').then((res) => res.data.user),
};

export const eventsApi = {
  list: (includePast = false) =>
    http
      .get<EventItem[]>('/events', { params: includePast ? { includePast: true } : undefined })
      .then((res) => res.data),
  search: (filters: EventFilters) =>
    http.get<EventItem[]>('/events/search', { params: filters }).then((res) => res.data),
  get: (id: string) => http.get<EventItem>(`/events/${id}`).then((res) => res.data),
  create: (input: EventInput) => http.post<EventItem>('/events', input).then((res) => res.data),
  update: (id: string, input: Partial<EventInput>) =>
    http.put<EventItem>(`/events/${id}`, input).then((res) => res.data),
  remove: (id: string) => http.delete(`/events/${id}`).then(() => undefined),
  addSeats: (id: string, seats: number) =>
    http.post<EventItem>(`/events/${id}/add-seats`, { seats }).then((res) => res.data),
  stats: () => http.get<EventStats>('/events/stats').then((res) => res.data),
};

export const bookingsApi = {
  book: (eventId: string, tickets: number) =>
    http.post<Booking>(`/events/${eventId}/book`, { tickets }).then((res) => res.data),
  mine: () => http.get<Booking[]>('/bookings/me').then((res) => res.data),
  cancel: (bookingId: string) =>
    http.post<Booking>(`/bookings/${bookingId}/cancel`).then((res) => res.data),
};