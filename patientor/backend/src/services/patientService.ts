import { asc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { patients } from '../db/schema.ts';
import entryService from './entryService.ts';
import type { Patient, NonSensitivePatient, NewPatient } from '../types.ts';

const getNonSensitivePatients = async (): Promise<NonSensitivePatient[]> => {
    return db
        .select({
            id: patients.id,
            name: patients.name,
            dateOfBirth: patients.dateOfBirth,
            gender: patients.gender,
            occupation: patients.occupation,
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
