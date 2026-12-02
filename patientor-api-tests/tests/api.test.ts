import { test, expect, type APIRequestContext } from '@playwright/test';
import {
  adminUser,
  auth,
  findPatientId,
  newHealthCheckEntry,
  newPatient,
  regularUser,
  resetDatabase,
  setUpUsers,
  signUp,
  UNKNOWN_ID,
} from './helpers';

// Every test starts from a freshly reset database with one regular user and
// one admin, so tests do not depend on each other (they run one at a time;
// see playwright.config.ts).
let userToken: string;
let adminToken: string;

test.beforeEach(async ({ request }) => {
  ({ userToken, adminToken } = await setUpUsers(request));
});

test.describe('GET /api/ping', () => {
  test('returns pong without a token', async ({ request }) => {
    const response = await request.get('/api/ping');
    expect(response.status()).toBe(200);
    expect(await response.text()).toBe('pong');
  });
});

test.describe('Authentication', () => {
  test('protected routes return 401 without a token', async ({ request }) => {
    for (const path of ['/api/patients', '/api/diagnoses', `/api/patients/${UNKNOWN_ID}/entries`]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(401);
      expect(await response.json()).toEqual({ error: 'token missing' });
    }
  });

  test('validation does not run before authentication', async ({ request }) => {
    const response = await request.post('/api/patients', { data: { name: 'No token' } });
    expect(response.status()).toBe(401);
  });

  test('an invalid token returns 401', async ({ request }) => {
    const response = await request.get('/api/patients', { headers: auth('not-a-real-token') });
    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: 'token invalid' });
  });

  test('login returns a token, the username and the role', async ({ request }) => {
    const response = await request.post('/api/login', {
      data: { email: regularUser.email, password: regularUser.password },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.token).toEqual(expect.any(String));
    expect(body.username).toBe(regularUser.username);
    expect(body.role).toBe('user');
  });

  test('the admin created with make-admin logs in with role admin', async ({ request }) => {
    const response = await request.post('/api/login', {
      data: { email: adminUser.email, password: adminUser.password },
    });
    expect((await response.json()).role).toBe('admin');
  });

  test('login with a wrong password returns 401', async ({ request }) => {
    const response = await request.post('/api/login', {
      data: { email: regularUser.email, password: 'wrong-password' },
    });
    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: 'invalid email or password' });
  });

  test('a disabled account cannot use its token or log in', async ({ request }) => {
    const users = await (await request.get('/api/users', { headers: auth(adminToken) })).json();
    const user = users.find((u: { username: string }) => u.username === regularUser.username);

    const disable = await request.patch(`/api/users/${user.id}`, {
      headers: auth(adminToken),
      data: { disabled: true },
    });
    expect(disable.status()).toBe(200);

    const withOldToken = await request.get('/api/patients', { headers: auth(userToken) });
    expect(withOldToken.status()).toBe(401);

    const loginAgain = await request.post('/api/login', {
      data: { email: regularUser.email, password: regularUser.password },
    });
    expect(loginAgain.status()).toBe(401);
    expect(await loginAgain.json()).toEqual({ error: 'account is disabled' });
  });
});

test.describe('Sign-up and username availability', () => {
  test('sign-up creates a regular user and never returns the email or password', async ({ request }) => {
    const created = await signUp(request, {
      username: 'New_Person',
      email: 'New.Person@Example.com',
      password: 'a-long-password',
    });
    expect(created.username).toBe('new_person');
    expect(created.role).toBe('user');
    expect(created).not.toHaveProperty('email');
    expect(created).not.toHaveProperty('passwordHash');
  });

  test('a taken username is rejected case-insensitively', async ({ request }) => {
    const response = await request.post('/api/users', {
      data: { username: 'TEST_USER', email: 'other@example.com', password: 'a-long-password' },
    });
    expect(response.status()).toBe(409);
    expect(await response.json()).toEqual({ error: 'username already taken' });
  });

  test('a taken email is rejected', async ({ request }) => {
    const response = await request.post('/api/users', {
      data: { username: 'someone_else', email: regularUser.email, password: 'a-long-password' },
    });
    expect(response.status()).toBe(409);
    expect(await response.json()).toEqual({ error: 'email already in use' });
  });

  test('reserved usernames are rejected at sign-up', async ({ request }) => {
    for (const username of ['admin', 'Administrator', 'ROOT', 'system', 'support']) {
      const response = await request.post('/api/users', {
        data: { username, email: `${username}@example.com`, password: 'a-long-password' },
      });
      expect(response.status(), username).toBe(400);
    }
  });

  test('invalid usernames and short passwords return 400', async ({ request }) => {
    const badUsername = await request.post('/api/users', {
      data: { username: 'a b', email: 'bad@example.com', password: 'a-long-password' },
    });
    expect(badUsername.status()).toBe(400);

    const shortPassword = await request.post('/api/users', {
      data: { username: 'short_pw', email: 'short@example.com', password: 'short' },
    });
    expect(shortPassword.status()).toBe(400);
  });

  test('availability: a free username is available', async ({ request }) => {
    const response = await request.get('/api/users/availability', { params: { username: 'free_name' } });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ available: true });
  });

  test('availability: a taken username reports "taken"', async ({ request }) => {
    const response = await request.get('/api/users/availability', { params: { username: 'Test_User' } });
    expect(await response.json()).toEqual({ available: false, reason: 'taken' });
  });

  test('availability: a reserved username reports "reserved"', async ({ request }) => {
    const response = await request.get('/api/users/availability', { params: { username: 'Admin' } });
    expect(await response.json()).toEqual({ available: false, reason: 'reserved' });
  });

  test('availability: an invalid username returns 400', async ({ request }) => {
    const response = await request.get('/api/users/availability', { params: { username: 'x' } });
    expect(response.status()).toBe(400);
  });
});

test.describe('Admin-only user routes', () => {
  test('a regular user gets 403 when listing users', async ({ request }) => {
    const response = await request.get('/api/users', { headers: auth(userToken) });
    expect(response.status()).toBe(403);
    expect(await response.json()).toEqual({ error: 'admin privileges required' });
  });

  test('an admin can list users, without password hashes', async ({ request }) => {
    const response = await request.get('/api/users', { headers: auth(adminToken) });
    expect(response.status()).toBe(200);
    const users = await response.json();
    expect(users.map((u: { username: string }) => u.username).sort())
      .toEqual([adminUser.username, regularUser.username].sort());
    for (const user of users) {
      expect(user).not.toHaveProperty('passwordHash');
    }
  });
});

test.describe('Diagnoses', () => {
  test('lists the 15 seeded diagnoses', async ({ request }) => {
    const response = await request.get('/api/diagnoses', { headers: auth(userToken) });
    expect(response.status()).toBe(200);
    const diagnoses = await response.json();
    expect(diagnoses).toHaveLength(15);
    for (const diagnosis of diagnoses) {
      expect(typeof diagnosis.code).toBe('string');
      expect(typeof diagnosis.name).toBe('string');
    }
  });

  test('only admins can create diagnoses', async ({ request }) => {
    const diagnosis = { code: 'T00.1', name: 'Test diagnosis' };

    const asUser = await request.post('/api/diagnoses', { headers: auth(userToken), data: diagnosis });
    expect(asUser.status()).toBe(403);

    const asAdmin = await request.post('/api/diagnoses', { headers: auth(adminToken), data: diagnosis });
    expect(asAdmin.status()).toBe(201);
    expect(await asAdmin.json()).toMatchObject(diagnosis);
  });
});

test.describe('Patients', () => {
  test('lists the 5 seeded patients without the ssn', async ({ request }) => {
    const response = await request.get('/api/patients', { headers: auth(userToken) });
    expect(response.status()).toBe(200);
    const patients = await response.json();
    expect(patients).toHaveLength(5);
    for (const patient of patients) {
      expect(patient).not.toHaveProperty('ssn');
      expect(patient).not.toHaveProperty('entries');
      expect(patient).toHaveProperty('latestHealthCheckRating');
    }
  });

  test('returns one patient with ssn and entries', async ({ request }) => {
    const id = await findPatientId(request, userToken, 'John McClane');
    const response = await request.get(`/api/patients/${id}`, { headers: auth(userToken) });
    expect(response.status()).toBe(200);
    const patient = await response.json();
    expect(patient.ssn).toBe('090786-122X');
    expect(patient.entries).toHaveLength(1);
    // Seeded entries have no author.
    expect(patient.entries[0].createdBy).toBeNull();
  });

  test('unknown ids return 404 and malformed ids return 400', async ({ request }) => {
    const unknown = await request.get(`/api/patients/${UNKNOWN_ID}`, { headers: auth(userToken) });
    expect(unknown.status()).toBe(404);
    expect(await unknown.json()).toEqual({ error: 'patient not found' });

    const malformed = await request.get('/api/patients/not-a-uuid', { headers: auth(userToken) });
    expect(malformed.status()).toBe(400);
    expect(await malformed.json()).toEqual({ error: 'malformatted id' });
  });

  test('a regular user can create a patient', async ({ request }) => {
    const response = await request.post('/api/patients', { headers: auth(userToken), data: newPatient });
    expect(response.status()).toBe(201);
    const created = await response.json();
    expect(created).toMatchObject(newPatient);
    expect(created.id).toEqual(expect.any(String));
    expect(created.entries).toEqual([]);
  });

  test('missing fields return 400', async ({ request }) => {
    const response = await request.post('/api/patients', {
      headers: auth(userToken),
      data: { name: 'Incomplete Patient' },
    });
    expect(response.status()).toBe(400);
  });

  test('an invalid gender returns 400', async ({ request }) => {
    const response = await request.post('/api/patients', {
      headers: auth(userToken),
      data: { ...newPatient, gender: 'invalid_gender' },
    });
    expect(response.status()).toBe(400);
  });

  test('a regular user can edit a patient', async ({ request }) => {
    const id = await findPatientId(request, userToken, 'Martin Riggs');
    const response = await request.put(`/api/patients/${id}`, {
      headers: auth(userToken),
      data: { ...newPatient, name: 'Martin Riggs Jr.' },
    });
    expect(response.status()).toBe(200);
    expect((await response.json()).name).toBe('Martin Riggs Jr.');
  });

  test('a regular user gets 403 when deleting a patient', async ({ request }) => {
    const id = await findPatientId(request, userToken, 'John McClane');
    const response = await request.delete(`/api/patients/${id}`, { headers: auth(userToken) });
    expect(response.status()).toBe(403);

    const stillThere = await request.get(`/api/patients/${id}`, { headers: auth(userToken) });
    expect(stillThere.status()).toBe(200);
  });

  test('an admin can delete a patient, together with their entries', async ({ request }) => {
    const id = await findPatientId(request, adminToken, 'John McClane');
    const response = await request.delete(`/api/patients/${id}`, { headers: auth(adminToken) });
    expect(response.status()).toBe(204);

    const gone = await request.get(`/api/patients/${id}`, { headers: auth(adminToken) });
    expect(gone.status()).toBe(404);
    const entries = await request.get(`/api/patients/${id}/entries`, { headers: auth(adminToken) });
    expect(entries.status()).toBe(404);
  });
});

test.describe('Entries', () => {
  let patientId: string;

  test.beforeEach(async ({ request }) => {
    patientId = await findPatientId(request, userToken, 'Hans Gruber');
  });

  const addEntry = async (request: APIRequestContext) => {
    const response = await request.post(`/api/patients/${patientId}/entries`, {
      headers: auth(userToken),
      data: newHealthCheckEntry,
    });
    expect(response.status()).toBe(201);
    return response.json();
  };

  test('a regular user can add an entry, which records the author', async ({ request }) => {
    const entry = await addEntry(request);
    expect(entry).toMatchObject(newHealthCheckEntry);
    expect(entry.createdBy).toEqual({ id: expect.any(String), username: regularUser.username });
    expect(entry.createdBy).not.toHaveProperty('email');

    const list = await request.get(`/api/patients/${patientId}/entries`, { headers: auth(userToken) });
    expect(await list.json()).toHaveLength(1);
  });

  test('the new HealthCheck rating appears in the patient list', async ({ request }) => {
    await addEntry(request);
    const patients = await (await request.get('/api/patients', { headers: auth(userToken) })).json();
    const hans = patients.find((p: { id: string }) => p.id === patientId);
    expect(hans.latestHealthCheckRating).toBe(newHealthCheckEntry.healthCheckRating);
  });

  test('unknown diagnosis codes return 400', async ({ request }) => {
    const response = await request.post(`/api/patients/${patientId}/entries`, {
      headers: auth(userToken),
      data: { ...newHealthCheckEntry, diagnosisCodes: ['NOT-A-CODE'] },
    });
    expect(response.status()).toBe(400);
  });

  test('an invalid health check rating returns 400', async ({ request }) => {
    const response = await request.post(`/api/patients/${patientId}/entries`, {
      headers: auth(userToken),
      data: { ...newHealthCheckEntry, healthCheckRating: 7 },
    });
    expect(response.status()).toBe(400);
  });

  test('an entry for an unknown patient returns 404', async ({ request }) => {
    const response = await request.post(`/api/patients/${UNKNOWN_ID}/entries`, {
      headers: auth(userToken),
      data: newHealthCheckEntry,
    });
    expect(response.status()).toBe(404);
  });

  test('a regular user can edit an entry', async ({ request }) => {
    const entry = await addEntry(request);
    const response = await request.put(`/api/patients/${patientId}/entries/${entry.id}`, {
      headers: auth(userToken),
      data: { ...newHealthCheckEntry, description: 'Updated description' },
    });
    expect(response.status()).toBe(200);
    expect((await response.json()).description).toBe('Updated description');
  });

  test('only admins can delete entries', async ({ request }) => {
    const entry = await addEntry(request);
    const path = `/api/patients/${patientId}/entries/${entry.id}`;

    const asUser = await request.delete(path, { headers: auth(userToken) });
    expect(asUser.status()).toBe(403);

    const asAdmin = await request.delete(path, { headers: auth(adminToken) });
    expect(asAdmin.status()).toBe(204);

    const list = await request.get(`/api/patients/${patientId}/entries`, { headers: auth(adminToken) });
    expect(await list.json()).toHaveLength(0);
  });

  test('a user who created entries cannot be deleted (409)', async ({ request }) => {
    await addEntry(request);
    const users = await (await request.get('/api/users', { headers: auth(adminToken) })).json();
    const user = users.find((u: { username: string }) => u.username === regularUser.username);

    const response = await request.delete(`/api/users/${user.id}`, { headers: auth(adminToken) });
    expect(response.status()).toBe(409);
  });
});

test.describe('Testing reset', () => {
  test('removes created data and users, and restores the seed', async ({ request }) => {
    await request.post('/api/patients', { headers: auth(userToken), data: newPatient });

    await resetDatabase(request);

    // Users are gone too, so the old token no longer belongs to anyone.
    const withOldToken = await request.get('/api/patients', { headers: auth(userToken) });
    expect(withOldToken.status()).toBe(401);

    const { userToken: freshToken } = await setUpUsers(request);
    const patients = await (await request.get('/api/patients', { headers: auth(freshToken) })).json();
    expect(patients).toHaveLength(5);
  });
});
