import { db } from './index.ts';
import { diagnoses, entries, entryDiagnoses, patients } from './schema.ts';
import { toEntryColumns } from './entryMapper.ts';
import diagnosesData from '../../data/diagnoses.ts';
import patientsData from '../../data/patients.ts';

// Inserted vs. total rows for each table, so skipped rows are visible.
export interface SeedSummary {
    diagnoses: { inserted: number, total: number };
    patients: { inserted: number, total: number };
    entries: { inserted: number, total: number };
    entryDiagnoses: { inserted: number, total: number };
}

// Inserts the sample patients, entries and diagnoses. Idempotent: rows that
// already exist (same primary key) are skipped. Used by the db:seed script
// and by POST /api/testing/reset.
export const seedDatabase = async (): Promise<SeedSummary> => {
    const insertedDiagnoses = await db
        .insert(diagnoses)
        .values(diagnosesData)
        .onConflictDoNothing()
        .returning({ code: diagnoses.code });

    const patientRows = patientsData.map(({ entries: _entries, ...patient }) => patient);
    const insertedPatients = await db
        .insert(patients)
        .values(patientRows)
        .onConflictDoNothing()
        .returning({ id: patients.id });

    const entryRows = patientsData.flatMap(p =>
        p.entries.map(e => ({ id: e.id, patientId: p.id, ...toEntryColumns(e) })),
    );
    const insertedEntries = entryRows.length === 0 ? [] : await db
        .insert(entries)
        .values(entryRows)
        .onConflictDoNothing()
        .returning({ id: entries.id });

    const entryDiagnosisRows = patientsData.flatMap(p =>
        p.entries.flatMap(e => (e.diagnosisCodes ?? []).map(code => ({ entryId: e.id, diagnosisCode: code }))),
    );
    const insertedEntryDiagnoses = entryDiagnosisRows.length === 0 ? [] : await db
        .insert(entryDiagnoses)
        .values(entryDiagnosisRows)
        .onConflictDoNothing()
        .returning({ entryId: entryDiagnoses.entryId });

    return {
        diagnoses: { inserted: insertedDiagnoses.length, total: diagnosesData.length },
        patients: { inserted: insertedPatients.length, total: patientRows.length },
        entries: { inserted: insertedEntries.length, total: entryRows.length },
        entryDiagnoses: { inserted: insertedEntryDiagnoses.length, total: entryDiagnosisRows.length },
    };
};
