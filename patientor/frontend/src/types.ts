export interface Diagnosis {
  code: string;
  name: string;
  latin?: string;
}

export enum Gender {
  Male = "male",
  Female = "female",
  Other = "other"
}

export interface Patient {
  id: string;
  name: string;
  occupation: string;
  gender: Gender;
  ssn: string;
  dateOfBirth: string;
  entries: EntryWithAuthor[]
}

export type NonSensitivePatient = Omit<Patient, 'ssn' | 'entries'>;

// Row of the patient list (GET /api/patients): the rating comes from the
// patient's latest HealthCheck entry and is null when there is none.
export type PatientListItem = NonSensitivePatient & {
  latestHealthCheckRating: HealthCheckRating | null;
};

export type PatientFormValues = Omit<Patient, "id" | "entries">;

interface BaseEntry {
  id: string;
  description: string;
  date: string;
  specialist: string;
  diagnosisCodes?: Array<Diagnosis['code']>;
}

export const HealthCheckRating = {
  Healthy: 0,
  LowRisk: 1,
  HighRisk: 2,
  CriticalRisk: 3,
} as const;

export type HealthCheckRating = typeof HealthCheckRating[keyof typeof HealthCheckRating];

interface HealthCheckEntry extends BaseEntry {
  type: "HealthCheck";
  healthCheckRating: HealthCheckRating;
}

interface OccupationalHealthcareEntry extends BaseEntry {
  type: "OccupationalHealthcare";
  sickLeave?: { startDate: string, endDate: string };
  employerName: string;
}

interface HospitalEntry extends BaseEntry {
  type: "Hospital";
  discharge: { date: string, criteria: string }
}

export type Entry =
  | HospitalEntry
  | OccupationalHealthcareEntry
  | HealthCheckEntry;

type UnionOmit<T, K extends string | number | symbol> = T extends unknown ? Omit<T, K> : never;

export type EntryWithoutId = UnionOmit<Entry, 'id'>;

// Public information about the user who created an entry.
export interface EntryAuthor {
  id: string;
  username: string;
}

export type EntryWithAuthor = Entry & { createdBy: EntryAuthor | null };

export type Role = 'user' | 'admin';

// Returned by POST /api/login and kept in localStorage.
export interface LoggedUser {
  token: string;
  id: string;
  username: string;
  role: Role;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface SignUpValues {
  username: string;
  email: string;
  password: string;
}

export type UsernameAvailability =
  | { available: true }
  | { available: false, reason: 'reserved' | 'taken' };

// Every error response from the backend has this shape.
export interface ErrorResponse {
  error: string;
}

// State of a request whose data is shown on a page.
export type LoadStatus =
  | { state: 'loading' }
  | { state: 'loaded' }
  | { state: 'error', message: string };

// Returned by sign-up / admin user creation.
export interface CreatedUser {
  id: string;
  username: string;
  role: Role;
  createdAt: string;
}

// A row of the admin user list (GET /api/users).
export interface UserListItem {
  id: string;
  username: string;
  email: string;
  role: Role;
  disabled: boolean;
  createdAt: string;
}
