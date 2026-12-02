import { expect, type APIRequestContext, type Page } from '@playwright/test';

// The frontend (baseURL) talks to this backend; test setup calls it directly.
export const API_URL = process.env.API_URL ?? 'http://localhost:3001';

export interface TestUser {
  username: string;
  email: string;
  password: string;
}

export const regularUser: TestUser = {
  username: 'e2e_user',
  email: 'e2e.user@example.com',
  password: 'user-password-123',
};

export const adminUser: TestUser = {
  username: 'e2e_admin',
  email: 'e2e.admin@example.com',
  password: 'admin-password-123',
};

// Empties the test database and reseeds the sample patients and diagnoses.
// Only available when the backend runs with NODE_ENV=test.
export const resetDatabase = async (request: APIRequestContext) => {
  const response = await request.post(`${API_URL}/api/testing/reset`);
  expect(response.status(), 'testing reset failed: is the backend running with NODE_ENV=test?').toBe(204);
};

export const createUser = async (request: APIRequestContext, user: TestUser) => {
  const response = await request.post(`${API_URL}/api/users`, { data: user });
  expect(response.status()).toBe(201);
};

export const createAdmin = async (request: APIRequestContext, user: TestUser) => {
  await createUser(request, user);
  const response = await request.post(`${API_URL}/api/testing/make-admin`, { data: { email: user.email } });
  expect(response.status()).toBe(200);
};

// MUI adds " *" to required labels, so labels are matched by their start.
export const fillLoginForm = async (page: Page, user: TestUser) => {
  await page.getByLabel(/^Email/).fill(user.email);
  await page.getByLabel(/^Password/).fill(user.password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
};

export const logInThroughUi = async (page: Page, user: TestUser) => {
  await page.goto('/login');
  await fillLoginForm(page, user);
  await expect(page.getByText(`Logged in as ${user.username}`)).toBeVisible();
};
