import { relations, sql } from 'drizzle-orm';
import {
    boolean,
    check,
    date,
    index,
    integer,
    pgEnum,
    pgTable,
    primaryKey,
    text,
    timestamp,
    uniqueIndex,
    uuid,
} from 'drizzle-orm/pg-core';

export const genderEnum = pgEnum('gender', ['female', 'male', 'other']);

export const userRoleEnum = pgEnum('user_role', ['user', 'admin']);

export const entryTypeEnum = pgEnum('entry_type', ['HealthCheck', 'OccupationalHealthcare', 'Hospital']);

export const users = pgTable('users', {
    id: uuid('id').primaryKey().defaultRandom(),
    // Stored lowercase; the unique index on lower() also guards against mixed-case duplicates.
    username: text('username').notNull(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: userRoleEnum('role').notNull().default('user'),
    disabled: boolean('disabled').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
    uniqueIndex('users_username_lower_idx').on(sql`lower(${table.username})`),
    uniqueIndex('users_email_lower_idx').on(sql`lower(${table.email})`),
    check('users_username_format', sql`${table.username} ~ '^[A-Za-z0-9_]{3,20}$'`),
]);

export const patients = pgTable('patients', {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    dateOfBirth: date('date_of_birth', { mode: 'string' }).notNull(),
    ssn: text('ssn').notNull(),
    gender: genderEnum('gender').notNull(),
    occupation: text('occupation').notNull(),
});

export const diagnoses = pgTable('diagnoses', {
    code: text('code').primaryKey(),
    name: text('name').notNull(),
    latin: text('latin'),
});

// Single-table design: type-specific columns are nullable and the CHECK
// constraints make sure each entry type has the fields it requires.
export const entries = pgTable('entries', {
    id: uuid('id').primaryKey().defaultRandom(),
    patientId: uuid('patient_id').notNull().references(() => patients.id, { onDelete: 'cascade' }),
    type: entryTypeEnum('type').notNull(),
    description: text('description').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    specialist: text('specialist').notNull(),
    // Nullable because seeded entries have no author. RESTRICT: a user with
    // entries cannot be deleted (the account should be disabled instead).
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'restrict' }),
    // HealthCheck
    healthCheckRating: integer('health_check_rating'),
    // OccupationalHealthcare
    employerName: text('employer_name'),
    sickLeaveStartDate: date('sick_leave_start_date', { mode: 'string' }),
    sickLeaveEndDate: date('sick_leave_end_date', { mode: 'string' }),
    // Hospital
    dischargeDate: date('discharge_date', { mode: 'string' }),
    dischargeCriteria: text('discharge_criteria'),
}, (table) => [
    index('entries_patient_id_idx').on(table.patientId),
    check(
        'entries_health_check_fields',
        sql`${table.type} <> 'HealthCheck' OR (${table.healthCheckRating} IS NOT NULL AND ${table.healthCheckRating} BETWEEN 0 AND 3)`,
    ),
    check(
        'entries_occupational_fields',
        sql`${table.type} <> 'OccupationalHealthcare' OR ${table.employerName} IS NOT NULL`,
    ),
    check(
        'entries_sick_leave_pair',
        sql`(${table.sickLeaveStartDate} IS NULL) = (${table.sickLeaveEndDate} IS NULL)`,
    ),
    check(
        'entries_hospital_fields',
        sql`${table.type} <> 'Hospital' OR (${table.dischargeDate} IS NOT NULL AND ${table.dischargeCriteria} IS NOT NULL)`,
    ),
]);

export const entryDiagnoses = pgTable('entry_diagnoses', {
    entryId: uuid('entry_id').notNull().references(() => entries.id, { onDelete: 'cascade' }),
    diagnosisCode: text('diagnosis_code').notNull().references(() => diagnoses.code, { onDelete: 'restrict' }),
}, (table) => [
    primaryKey({ columns: [table.entryId, table.diagnosisCode] }),
]);

// Relations are only used by Drizzle's relational query API (db.query.*);
// they do not change the database schema.
export const patientsRelations = relations(patients, ({ many }) => ({
    entries: many(entries),
}));

export const usersRelations = relations(users, ({ many }) => ({
    entries: many(entries),
}));

export const entriesRelations = relations(entries, ({ one, many }) => ({
    patient: one(patients, { fields: [entries.patientId], references: [patients.id] }),
    author: one(users, { fields: [entries.createdBy], references: [users.id] }),
    entryDiagnoses: many(entryDiagnoses),
}));

export const entryDiagnosesRelations = relations(entryDiagnoses, ({ one }) => ({
    entry: one(entries, { fields: [entryDiagnoses.entryId], references: [entries.id] }),
    diagnosis: one(diagnoses, { fields: [entryDiagnoses.diagnosisCode], references: [diagnoses.code] }),
}));
