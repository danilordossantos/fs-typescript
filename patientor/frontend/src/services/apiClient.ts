import axios from 'axios';
import { apiBaseUrl } from '../constants';
import { getErrorMessage } from '../utils';
import userStorage from './userStorage';

// Every backend call goes through this client, so the token and 401 handling
// live in one place. The interceptors are registered when this module loads,
// before any request is sent: axios builds the interceptor chain when a request
// starts, so an interceptor added later (e.g. in a React effect) would miss
// requests that are already in flight.
const apiClient = axios.create({ baseURL: apiBaseUrl });

// JWT of the logged-in user (Full Stack Open part 5 pattern).
let token: string | null = null;

export const setToken = (newToken: string | null) => {
  token = newToken;
};

apiClient.interceptors.request.use((config) => {
  if (token !== null) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

// ---------- Session end on 401 ----------

type SessionEndedListener = (message: string) => void;

let sessionEndedListener: SessionEndedListener | null = null;
// Kept until a listener subscribes, so a 401 is never lost.
let pendingMessage: string | null = null;

const sessionEndedMessage = (serverMessage: string) =>
  serverMessage === 'account is disabled'
    ? 'Your account has been disabled. Contact an administrator.'
    : 'Your session has expired. Please log in again.';

// Subscribes the app to session ends; returns the unsubscribe function.
export const onSessionEnded = (listener: SessionEndedListener) => {
  sessionEndedListener = listener;
  if (pendingMessage !== null) {
    listener(pendingMessage);
    pendingMessage = null;
  }
  return () => {
    if (sessionEndedListener === listener) {
      sessionEndedListener = null;
    }
  };
};

// A 401 on a request that carried a token means the session is no longer valid
// (expired, tampered, disabled or deleted account). A 401 without a token, such
// as a wrong password on login, is left to the caller.
apiClient.interceptors.response.use(
  response => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)
      && error.response?.status === 401
      && error.config?.headers.has('Authorization')
      // Several requests can fail at once; only the first one ends the session.
      && token !== null) {
      token = null;
      userStorage.clear();
      const message = sessionEndedMessage(getErrorMessage(error));
      if (sessionEndedListener) {
        sessionEndedListener(message);
      } else {
        pendingMessage = message;
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
