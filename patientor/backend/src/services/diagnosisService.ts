import { asc, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { diagnoses } from '../db/schema.ts';
import { HttpError } from '../errors.ts';
import type { Diagnosis } from '../types.ts';

const getDiagnoses = async (): Promise<Diagnosis[]> => {
    const rows = await db.select().from(diagnoses).orderBy(asc(diagnoses.code));
    return rows.map(({ code, name, latin }) => ({
        code,
        name,
        ...(latin !== null && { latin }),
    }));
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

export default { getDiagnoses, assertDiagnosisCodesExist };
