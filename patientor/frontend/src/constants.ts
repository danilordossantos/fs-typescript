export const apiBaseUrl = 'http://localhost:3001/api';

// Same rules as the backend's UsernameSchema and NewUserSchema.
export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const USERNAME_RULES = 'Letters, numbers and underscores (3-20 characters)';
export const MIN_PASSWORD_LENGTH = 8;
