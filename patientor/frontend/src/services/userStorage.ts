import { LoggedUser } from '../types';

const STORAGE_KEY = 'loggedPatientorUser';

const isLoggedUser = (value: unknown): value is LoggedUser =>
  typeof value === 'object' && value !== null
  && 'token' in value && typeof value.token === 'string'
  && 'id' in value && typeof value.id === 'string'
  && 'username' in value && typeof value.username === 'string'
  && 'role' in value && (value.role === 'user' || value.role === 'admin');

// Returns the stored user, or null if nothing (or something invalid) is stored.
const load = (): LoggedUser | null => {
  const json = window.localStorage.getItem(STORAGE_KEY);
  if (!json) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(json);
    return isLoggedUser(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const save = (user: LoggedUser) => {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
};

const clear = () => {
  window.localStorage.removeItem(STORAGE_KEY);
};

export default { load, save, clear };
