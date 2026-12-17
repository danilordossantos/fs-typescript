import { expect, type APIRequestContext } from '@playwright/test';

export interface TestUser {
  username: string;
  email: string;
  password: string;
}

export const regularUser: TestUser = {
  username: 'test_user',
  email: 'user@example.com',
  password: 'user-password-123',
};

export const adminUser: TestUser = {
  username: 'test_admin',
  email: 'admin@example.com',
  password: 'admin-password-123',
};

// Empties the test database and reseeds the sample patients and diagnoses.
// Only available when the backend runs with NODE_ENV=test.
export const resetDatabase = async (request: APIRequestContext) => {
  const response = await request.post('/api/testing/reset');
  expect(response.status(), 'testing reset failed: is the backend running with NODE_ENV=test?').toBe(204);
};

export const signUp = async (request: APIRequestContext, user: TestUser) => {
  const response = await request.post('/api/users', { data: user });
  expect(response.status()).toBe(201);
  return response.json();
};

export const makeAdmin = async (request: APIRequestContext, email: string) => {
  const response = await request.post('/api/testing/make-admin', { data: { email } });
  expect(response.status()).toBe(200);
};

export const login = async (request: APIRequestContext, user: TestUser): Promise<string> => {
  const response = await request.post('/api/login', {
    data: { email: user.email, password: user.password },
  });
  expect(response.status()).toBe(200);
  const body = await response.json();
  return body.token;
};

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

// Resets the database, creates a regular user and an admin through the API
// and returns a token for each.
export const setUpUsers = async (request: APIRequestContext) => {
  await resetDatabase(request);
  await signUp(request, regularUser);
  await signUp(request, adminUser);
  await makeAdmin(request, adminUser.email);
  return {
    userToken: await login(request, regularUser),
    adminToken: await login(request, adminUser),
  };
};

export const findPatientId = async (request: APIRequestContext, token: string, name: string): Promise<string> => {
  const response = await request.get('/api/patients', { headers: auth(token) });
  const patients: Array<{ id: string, name: string }> = await response.json();
  const patient = patients.find(p => p.name === name);
  expect(patient, `seeded patient ${name} not found`).toBeDefined();
  return patient!.id;
};

export const newPatient = {
  name: 'Test Patient',
  dateOfBirth: '1990-01-01',
  ssn: '010190-1234',
  gender: 'male',
  occupation: 'Developer',
};

export const newHealthCheckEntry = {
  type: 'HealthCheck',
  description: 'Annual checkup',
  date: '2024-03-15',
  specialist: 'Dr. Test',
  healthCheckRating: 1,
  diagnosisCodes: ['Z57.1'],
};

// A valid uuid that belongs to no row.
export const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';
