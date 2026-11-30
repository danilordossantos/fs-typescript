import { db } from './index.ts';
import { diagnoses, entries, entryDiagnoses, patients } from './schema.ts';
import diagnosesData from '../../data/diagnoses.ts';
import patientsData from '../../data/patients.ts';
import type { Entry } from '../types.ts';

type EntryRow = typeof entries.$inferInsert;

const toEntryRow = (patientId: string, entry: Entry): EntryRow => {
    const base = {
        id: entry.id,
        patientId,
        type: entry.type,
        description: entry.description,
        date: entry.date,
        specialist: entry.specialist,
    };

    switch (entry.type) {
        case 'HealthCheck':
            return { ...base, healthCheckRating: entry.healthCheckRating };
        case 'OccupationalHealthcare':
            return {
                ...base,
                employerName: entry.employerName,
                sickLeaveStartDate: entry.sickLeave?.startDate,
                sickLeaveEndDate: entry.sickLeave?.endDate,
            };
        case 'Hospital':
            return {
                ...base,
                dischargeDate: entry.discharge.date,
                dischargeCriteria: entry.discharge.criteria,
            };
        default: {
            const unhandled: never = entry;
            throw new Error(`Unhandled entry type: ${JSON.stringify(unhandled)}`);
        }
    }
};

// Idempotent: rows that already exist (same primary key) are skipped,
// so the script can be run more than once.
const seed = async () => {
    await db.insert(diagnoses).values(diagnosesData).onConflictDoNothing();

    const patientRows = patientsData.map(({ entries: _entries, ...patient }) => patient);
    await db.insert(patients).values(patientRows).onConflictDoNothing();

    const entryRows = patientsData.flatMap(p => p.entries.map(e => toEntryRow(p.id, e)));
    if (entryRows.length > 0) {
        await db.insert(entries).values(entryRows).onConflictDoNothing();
    }

    const entryDiagnosisRows = patientsData.flatMap(p =>
        p.entries.flatMap(e => (e.diagnosisCodes ?? []).map(code => ({ entryId: e.id, diagnosisCode: code }))),
    );
    if (entryDiagnosisRows.length > 0) {
        await db.insert(entryDiagnoses).values(entryDiagnosisRows).onConflictDoNothing();
    }

    console.log(
        `Seed finished: ${diagnosesData.length} diagnoses, ${patientRows.length} patients, `
        + `${entryRows.length} entries, ${entryDiagnosisRows.length} entry diagnoses.`,
    );
};

seed().catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
});
