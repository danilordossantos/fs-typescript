import { z } from 'zod';

export interface Diagnosis {
    code: string;
    name: string;
    latin?: string;
}

export const Gender = {
    Female: 'female',
    Male: 'male',
    Other: 'other',
} as const;

export type Gender = typeof Gender[keyof typeof Gender];

export const NewPatientSchema = z.object({
    name: z.string().trim().min(1),
    dateOfBirth: z.iso.date(),
    ssn: z.string().trim().min(1),
    gender: z.enum(Gender),
    occupation: z.string().trim().min(1)
});

export type NewPatient = z.infer<typeof NewPatientSchema>;
export interface Patient extends NewPatient {
    id: string;
    entries: EntryWithAuthor[]
}
export type NonSensitivePatient = Omit<Patient, 'ssn' | 'entries'>;

// Row of the patient list: no sensitive data, plus the rating of the patient's
// latest HealthCheck entry (null when there is none).
export type PatientListItem = NonSensitivePatient & {
    latestHealthCheckRating: HealthCheckRating | null;
};

// Shape of the static data used by the seed script (entries have no author).
export interface SeedPatient extends NewPatient {
    id: string;
    entries: Entry[]
}

interface BaseEntry {
    id: string;
    description: string;
    date: string;
    specialist: string;
    diagnosisCodes?: Array<Diagnosis['code']>;
}

const BaseEntrySchema = z.object({
    description: z.string().trim().min(1),
    date: z.iso.date(),
    specialist: z.string().trim().min(1),
    diagnosisCodes: z.array(z.string()).optional(),
});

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

const HealthCheckEntrySchema = BaseEntrySchema.extend({
    type: z.literal('HealthCheck'),
    healthCheckRating: z.union([
        z.literal(HealthCheckRating.Healthy),
        z.literal(HealthCheckRating.LowRisk),
        z.literal(HealthCheckRating.HighRisk),
        z.literal(HealthCheckRating.CriticalRisk),
    ],
        { error: 'healthCheckRating must be 0, 1, 2 or 3' }
    ),
});

interface OccupationalHealthcareEntry extends BaseEntry {
    type: "OccupationalHealthcare";
    sickLeave?: { startDate: string, endDate: string };
    employerName: string;
}

const OccupationalHealthcareEntrySchema = BaseEntrySchema.extend({
    type: z.literal('OccupationalHealthcare'),
    sickLeave: z.object({
        startDate: z.iso.date(),
        endDate: z.iso.date(),
    }).optional(),
    employerName: z.string().trim().min(1),
});

interface HospitalEntry extends BaseEntry {
    type: "Hospital";
    discharge: { date: string, criteria: string }
}

const HospitalEntrySchema = BaseEntrySchema.extend({
    type: z.literal('Hospital'),
    discharge: z.object({
        date: z.iso.date(),
        criteria: z.string().trim().min(1),
    }),
});

export type Entry =
    | HospitalEntry
    | OccupationalHealthcareEntry
    | HealthCheckEntry;

export const NewEntrySchema = z.discriminatedUnion('type', [
    HealthCheckEntrySchema,
    OccupationalHealthcareEntrySchema,
    HospitalEntrySchema,
]);

type UnionOmit<T, K extends string | number | symbol> = T extends unknown ? Omit<T, K> : never;

export type EntryWithoutId = UnionOmit<Entry, 'id'>;

// Public information about the user who created an entry (never the email).
export interface EntryAuthor {
    id: string;
    username: string;
}

export type EntryWithAuthor = Entry & { createdBy: EntryAuthor | null };

// ---------- Diagnoses ----------

export const NewDiagnosisSchema = z.object({
    code: z.string().trim().min(1).max(20),
    name: z.string().trim().min(1),
    latin: z.string().trim().min(1).optional(),
});

export type NewDiagnosis = z.infer<typeof NewDiagnosisSchema>;

// The code is the primary key (and referenced by entries), so it cannot be changed.
export const DiagnosisUpdateSchema = NewDiagnosisSchema.omit({ code: true });

export type DiagnosisUpdate = z.infer<typeof DiagnosisUpdateSchema>;

// ---------- Users and authentication ----------

export const Role = {
    User: 'user',
    Admin: 'admin',
} as const;

export type Role = typeof Role[keyof typeof Role];

// Usernames are stored lowercase, so uniqueness and reserved-name checks are case-insensitive.
export const UsernameSchema = z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_]{3,20}$/, 'username must be 3-20 characters long and contain only letters, numbers and underscores')
    .transform(username => username.toLowerCase());

const EmailSchema = z.string().trim().pipe(z.email()).transform(email => email.toLowerCase());

export const NewUserSchema = z.object({
    username: UsernameSchema,
    email: EmailSchema,
    // bcrypt only uses the first 72 bytes of a password.
    password: z.string().min(8, 'password must be at least 8 characters long').max(72),
});

export type NewUser = z.infer<typeof NewUserSchema>;

export const LoginSchema = z.object({
    email: EmailSchema,
    password: z.string().min(1),
});

export type LoginCredentials = z.infer<typeof LoginSchema>;

export const UserStatusSchema = z.object({
    disabled: z.boolean(),
});

export type UserStatus = z.infer<typeof UserStatusSchema>;

// The logged-in user, attached to the request by userExtractor.
export interface AuthUser {
    id: string;
    username: string;
    role: Role;
}

// Payload signed into the JWT.
export type TokenPayload = AuthUser;

export interface LoginResponse {
    token: string;
    id: string;
    username: string;
    role: Role;
}

// Returned by sign-up (never includes the email or password hash).
export interface CreatedUser {
    id: string;
    username: string;
    role: Role;
    createdAt: string;
}

// Returned by the admin user list.
export interface UserListItem {
    id: string;
    username: string;
    email: string;
    role: Role;
    disabled: boolean;
    createdAt: string;
}

export type UsernameAvailability =
    | { available: true }
    | { available: false, reason: 'reserved' | 'taken' };
