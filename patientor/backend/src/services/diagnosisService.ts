import { asc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { diagnoses } from '../db/schema.ts';
import { HttpError } from '../errors.ts';
import { getPgError, PG_UNIQUE_VIOLATION } from '../db/pgError.ts';
import type { Diagnosis, DiagnosisUpdate, NewDiagnosis } from '../types.ts';

const toDiagnosis = ({ code, name, latin }: typeof diagnoses.$inferSelect): Diagnosis => ({
    code,
    name,
    ...(latin !== null && { latin }),
});

const getDiagnoses = async (): Promise<Diagnosis[]> => {
    const rows = await db.select().from(diagnoses).orderBy(asc(diagnoses.code));
    return rows.map(toDiagnosis);
};

const addDiagnosis = async (diagnosis: NewDiagnosis): Promise<Diagnosis> => {
    try {
        const [added] = await db.insert(diagnoses).values(diagnosis).returning();
        return toDiagnosis(added);
    } catch (error: unknown) {
        if (getPgError(error)?.code === PG_UNIQUE_VIOLATION) {
            throw new HttpError(409, `diagnosis code ${diagnosis.code} already exists`);
        }
        throw error;
    }
};

// Replaces name and latin (an omitted latin is cleared).
const updateDiagnosis = async (code: string, { name, latin }: DiagnosisUpdate): Promise<Diagnosis> => {
    const [updated] = await db
        .update(diagnoses)
        .set({ name, latin: latin ?? null })
        .where(eq(diagnoses.code, code))
        .returning();
    if (!updated) {
        throw new HttpError(404, 'diagnosis not found');
    }
    return toDiagnosis(updated);
};

// Throws a 400 HttpError listing any codes that are not in the diagnoses table.
const assertDiagnosisCodesExist = async (codes: string[]): Promise<void> => {
    const uniqueCodes = [...new Set(codes)];
    if (uniqueCodes.length === 0) {
        return;
    }

    const found = await db
        .select({ code: diagnoses.code })
        .from(diagnoses)
        .where(inArray(diagnoses.code, uniqueCodes));
    const foundCodes = new Set(found.map(d => d.code));
    const unknown = uniqueCodes.filter(code => !foundCodes.has(code));

    if (unknown.length > 0) {
        throw new HttpError(400, `Unknown diagnosis codes: ${unknown.join(', ')}`);
    }
};

export default { getDiagnoses, addDiagnosis, updateDiagnosis, assertDiagnosisCodesExist };
