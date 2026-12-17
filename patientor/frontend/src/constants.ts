// Always relative: in production Express serves the frontend and the API from
// the same origin, and in development (`vite`) and E2E (`vite preview`) the
// Vite proxy forwards /api to the backend (see vite.config.ts).
export const apiBaseUrl = '/api';

// Same rules as the backend (UsernameSchema and the sign-up password check).
export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const USERNAME_RULES = 'Letters, numbers and underscores (3-20 characters)';
export const MIN_PASSWORD_LENGTH = 8;
