import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { db } from '../db/index.ts';
import { entries, entryDiagnoses, patients } from '../db/schema.ts';
import { toEntry, toEntryColumns } from '../db/entryMapper.ts';
import diagnosisService from './diagnosisService.ts';
import type { EntryWithAuthor, EntryWithoutId } from '../types.ts';

// Loads the author (id and username only, never the email) and diagnosis codes.
const withRelations = {
    author: { columns: { id: true, username: true } },
    entryDiagnoses: { columns: { diagnosisCode: true } },
} as const;

type EntryQueryResult = NonNullable<Awaited<ReturnType<typeof findEntry>>>;

const findEntry = (patientId: string, entryId: string) =>
    db.query.entries.findFirst({
        where: and(eq(entries.id, entryId), eq(entries.patientId, patientId)),
        with: withRelations,
    });

const fromQueryResult = ({ author, entryDiagnoses: codes, ...row }: EntryQueryResult): EntryWithAuthor =>
    toEntry(row, codes.map(c => c.diagnosisCode), author);

const patientExists = async (patientId: string): Promise<boolean> => {
    const rows = await db.select({ id: patients.id }).from(patients).where(eq(patients.id, patientId));
    return rows.length > 0;
};

const diagnosisRows = (entryId: string, entry: EntryWithoutId) =>
    [...new Set(entry.diagnosisCodes ?? [])].map(code => ({ entryId, diagnosisCode: code }));

// Returns the entries of a patient that is known to exist.
const getEntriesForPatient = async (patientId: string): Promise<EntryWithAuthor[]> => {
    const rows = await db.query.entries.findMany({
        where: eq(entries.patientId, patientId),
        with: withRelations,
        orderBy: [asc(entries.date)],
    });
    return rows.map(fromQueryResult);
};

// Returns undefined when the patient does not exist.
const getEntries = async (patientId: string): Promise<EntryWithAuthor[] | undefined> => {
    if (!(await patientExists(patientId))) {
        return undefined;
    }
    return getEntriesForPatient(patientId);
};

const getEntry = async (patientId: string, entryId: string): Promise<EntryWithAuthor | undefined> => {
    const row = await findEntry(patientId, entryId);
    return row ? fromQueryResult(row) : undefined;
};

// Returns undefined when the patient does not exist.
const addEntry = async (
    patientId: string,
    entry: EntryWithoutId,
    createdBy: string | null,
): Promise<EntryWithAuthor | undefined> => {
    if (!(await patientExists(patientId))) {
        return undefined;
    }
    await diagnosisService.assertDiagnosisCodesExist(entry.diagnosisCodes ?? []);

    // The id is generated here so the entry and its diagnoses can be inserted
    // in one batch (neon-http runs a batch as a single transaction).
    const id = randomUUID();
    const codes = diagnosisRows(id, entry);
    const queries: [BatchItem<'pg'>, ...BatchItem<'pg'>[]] = [
        db.insert(entries).values({ id, patientId, createdBy, ...toEntryColumns(entry) }),
    ];
    if (codes.length > 0) {
        queries.push(db.insert(entryDiagnoses).values(codes));
    }
    await db.batch(queries);

    return getEntry(patientId, id);
};

// Replaces the entry's data and diagnoses; the author is kept.
// Returns undefined when the entry does not exist for this patient.
const updateEntry = async (
    patientId: string,
    entryId: string,
    entry: EntryWithoutId,
): Promise<EntryWithAuthor | undefined> => {
    if (!(await findEntry(patientId, entryId))) {
        return undefined;
    }
    await diagnosisService.assertDiagnosisCodesExist(entry.diagnosisCodes ?? []);

    const codes = diagnosisRows(entryId, entry);
    const queries: [BatchItem<'pg'>, ...BatchItem<'pg'>[]] = [
        db.update(entries)
            .set(toEntryColumns(entry))
            .where(and(eq(entries.id, entryId), eq(entries.patientId, patientId))),
        db.delete(entryDiagnoses).where(eq(entryDiagnoses.entryId, entryId)),
    ];
    if (codes.length > 0) {
        queries.push(db.insert(entryDiagnoses).values(codes));
    }
    await db.batch(queries);

    return getEntry(patientId, entryId);
};

// Returns false when the entry does not exist for this patient.
const deleteEntry = async (patientId: string, entryId: string): Promise<boolean> => {
    const deleted = await db
        .delete(entries)
        .where(and(eq(entries.id, entryId), eq(entries.patientId, patientId)))
        .returning({ id: entries.id });
    return deleted.length > 0;
};

export default { getEntries, getEntriesForPatient, getEntry, addEntry, updateEntry, deleteEntry };
