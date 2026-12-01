import { db } from './index.ts';
import { diagnoses, entries, entryDiagnoses, patients } from './schema.ts';
import { toEntryColumns } from './entryMapper.ts';
import diagnosesData from '../../data/diagnoses.ts';
import patientsData from '../../data/patients.ts';

// Idempotent: rows that already exist (same primary key) are skipped,
// so the script can be run more than once. The summary reports how many
// rows were actually inserted, so skipped rows are visible.
const seed = async () => {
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

    const summary = (label: string, inserted: number, total: number) =>
        `${label}: ${inserted} inserted, ${total - inserted} already present`;

    console.log([
        'Seed finished.',
        summary('diagnoses', insertedDiagnoses.length, diagnosesData.length),
        summary('patients', insertedPatients.length, patientRows.length),
        summary('entries', insertedEntries.length, entryRows.length),
        summary('entry diagnoses', insertedEntryDiagnoses.length, entryDiagnosisRows.length),
    ].join('\n'));
};

seed().catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
});
