import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { entries, patients } from '../db/schema.ts';
import entryService from './entryService.ts';
import type { HealthCheckRating, Patient, PatientListItem, NewPatient } from '../types.ts';

// Renders "table"."column". Drizzle drops the table name from columns in a
// single-table query, which inside the correlated subquery below would turn
// patients.id into entries.id.
const qualified = (table: typeof entries | typeof patients, column: { name: string }) =>
    sql`${table}.${sql.identifier(column.name)}`;

// Rating of the patient's most recent HealthCheck entry. Entries only store a
// date, so on a tie the worst (highest) rating wins: the list errs on the side of caution.
const latestHealthCheckRating = sql<HealthCheckRating | null>`(
    select ${qualified(entries, entries.healthCheckRating)}
    from ${entries}
    where ${qualified(entries, entries.patientId)} = ${qualified(patients, patients.id)}
        and ${qualified(entries, entries.type)} = 'HealthCheck'
    order by ${qualified(entries, entries.date)} desc, ${qualified(entries, entries.healthCheckRating)} desc
    limit 1
)`;

const getNonSensitivePatients = async (): Promise<PatientListItem[]> => {
    return db
        .select({
            id: patients.id,
            name: patients.name,
            dateOfBirth: patients.dateOfBirth,
            gender: patients.gender,
            occupation: patients.occupation,
            latestHealthCheckRating,
        })
        .from(patients)
        .orderBy(asc(patients.name));
};

const getPatient = async (id: string): Promise<Patient | undefined> => {
    const [patient] = await db.select().from(patients).where(eq(patients.id, id));
    if (!patient) {
        return undefined;
    }
    const entries = await entryService.getEntriesForPatient(id);
    return { ...patient, entries };
};

const addPatient = async (patient: NewPatient): Promise<Patient> => {
    const [added] = await db.insert(patients).values(patient).returning();
    return { ...added, entries: [] };
};

// Returns undefined when the patient does not exist.
const updatePatient = async (id: string, patient: NewPatient): Promise<Patient | undefined> => {
    const [updated] = await db.update(patients).set(patient).where(eq(patients.id, id)).returning();
    if (!updated) {
        return undefined;
    }
    const entries = await entryService.getEntriesForPatient(id);
    return { ...updated, entries };
};

// Entries (and their diagnoses) are removed by ON DELETE CASCADE.
// Returns false when the patient does not exist.
const deletePatient = async (id: string): Promise<boolean> => {
    const deleted = await db.delete(patients).where(eq(patients.id, id)).returning({ id: patients.id });
    return deleted.length > 0;
};

export default { getNonSensitivePatients, getPatient, addPatient, updatePatient, deletePatient };
