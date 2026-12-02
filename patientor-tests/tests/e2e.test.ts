import { test, expect } from '@playwright/test';
import {
  adminUser,
  createAdmin,
  createUser,
  fillLoginForm,
  logInThroughUi,
  regularUser,
  resetDatabase,
} from './helpers';

// Every test starts from a freshly reset database with one regular user and
// one admin (created through the API; the admin with the test-only make-admin route).
test.beforeEach(async ({ request }) => {
  await resetDatabase(request);
  await createUser(request, regularUser);
  await createAdmin(request, adminUser);
});

test.describe('Authentication', () => {
  test('redirects to the login page when not logged in', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('a new user can sign up and is logged in right away', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Sign up' }).click();
    await expect(page).toHaveURL(/\/signup$/);

    await page.getByLabel(/^Username/).fill('new_person');
    // The availability check runs when the field loses focus.
    await page.getByLabel(/^Email/).click();
    await expect(page.getByText('Username available')).toBeVisible();

    await page.getByLabel(/^Email/).fill('new.person@example.com');
    await page.getByLabel(/^Password/).fill('a-long-password');
    await page.getByLabel(/^Confirm password/).fill('a-long-password');
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page.getByText('Logged in as new_person')).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });

  test('sign-up shows taken and reserved usernames', async ({ page }) => {
    await page.goto('/signup');

    await page.getByLabel(/^Username/).fill(regularUser.username);
    await page.getByLabel(/^Email/).click();
    await expect(page.getByText('This username is already taken')).toBeVisible();

    await page.getByLabel(/^Username/).fill('Admin');
    await page.getByLabel(/^Email/).click();
    await expect(page.getByText('This username is reserved')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign up' })).toBeDisabled();
  });

  test('an existing user can log in', async ({ page }) => {
    await logInThroughUi(page, regularUser);
    await expect(page).toHaveURL(/\/$/);
  });

  test('a wrong password shows an error', async ({ page }) => {
    await page.goto('/login');
    await fillLoginForm(page, { ...regularUser, password: 'wrong-password' });
    await expect(page.getByText('invalid email or password')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('logging out returns to the login page and protects the app again', async ({ page }) => {
    await logInThroughUi(page, regularUser);

    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText(/Logged in as/)).toHaveCount(0);

    // The session is gone after a reload too (localStorage was cleared).
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('Listing patients', () => {
  test.beforeEach(async ({ page }) => {
    await logInThroughUi(page, regularUser);
  });

  test('shows the column headers', async ({ page }) => {
    for (const name of ['Name', 'Gender', 'Occupation', 'Health Rating']) {
      await expect(page.getByRole('columnheader', { name })).toBeVisible();
    }
  });

  test('lists the seeded patients', async ({ page }) => {
    await expect(page.getByRole('link', { name: 'John McClane' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Martin Riggs' })).toBeVisible();
  });
});

test.describe('Adding a patient', () => {
  test('a new patient appears in the list', async ({ page }) => {
    await logInThroughUi(page, regularUser);
    const patientName = 'E2E Patient';

    await page.getByRole('button', { name: 'Add New Patient' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Add a new patient')).toBeVisible();

    await dialog.getByLabel('Name').fill(patientName);
    await dialog.getByLabel('Social security number').fill('010190-9999');
    await dialog.getByLabel('Date of birth').fill('1990-01-01');
    await dialog.getByLabel('Occupation').fill('Test Engineer');
    await dialog.getByRole('button', { name: 'Add', exact: true }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('link', { name: patientName })).toBeVisible();
  });
});

test.describe('Patient page', () => {
  test.beforeEach(async ({ page }) => {
    await logInThroughUi(page, regularUser);
    await page.getByRole('link', { name: 'John McClane' }).click();
    await expect(page).toHaveURL(/\/patients\/.+/);
  });

  test('shows the patient information and seeded entries', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /John McClane/ })).toBeVisible();
    await expect(page.getByText('090786-122X')).toBeVisible();
    await expect(page.getByText('New york city cop')).toBeVisible();
    await expect(page.getByText(/Thumb has healed/)).toBeVisible();
    await expect(page.getByText('Imported (sample data)')).toBeVisible();
  });

  test('a user can add a HealthCheck entry, shown with its author', async ({ page }) => {
    await page.getByRole('button', { name: 'Add New Entry' }).click();

    await page.getByLabel('Description', { exact: true }).fill('Annual checkup, all clear');
    await page.getByLabel('Date', { exact: true }).fill('2024-03-15');
    await page.getByLabel('Specialist', { exact: true }).fill('Dr. Test Specialist');
    await page.getByRole('button', { name: 'Add', exact: true }).click();

    await expect(page.getByText('Annual checkup, all clear')).toBeVisible();
    await expect(page.getByText(`Created by ${regularUser.username}`)).toBeVisible();
  });

  test('a regular user sees no delete buttons and no admin link', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Edit patient' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delete patient' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  });
});

test.describe('Admin', () => {
  test.beforeEach(async ({ page }) => {
    await logInThroughUi(page, adminUser);
  });

  test('sees the admin link and the users page', async ({ page }) => {
    await expect(page.getByText(`Logged in as ${adminUser.username} (admin)`)).toBeVisible();
    await page.getByRole('link', { name: 'Admin' }).click();
    await expect(page).toHaveURL(/\/admin\/users$/);
    await expect(page.getByText(regularUser.email)).toBeVisible();
  });

  test('deletes a patient after confirming', async ({ page }) => {
    await page.getByRole('link', { name: 'John McClane' }).click();
    await page.getByRole('button', { name: 'Delete patient' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Delete patient?')).toBeVisible();
    await expect(dialog.getByText('John McClane and all of their entries will be permanently deleted.')).toBeVisible();

    // Cancelling keeps the patient.
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { name: /John McClane/ })).toBeVisible();

    await page.getByRole('button', { name: 'Delete patient' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Martin Riggs' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'John McClane' })).toHaveCount(0);
  });
});
