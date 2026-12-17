import type { entries } from './schema.ts';
import { HealthCheckRating, type EntryAuthor, type EntryWithAuthor, type EntryWithoutId } from '../types.ts';

type EntryRow = typeof entries.$inferSelect;

export type EntryColumns = Omit<typeof entries.$inferInsert, 'id' | 'patientId' | 'createdBy'>;

// Every type-specific column is set explicitly (null when it does not apply),
// so an update that changes the entry type clears the old type's fields.
export const toEntryColumns = (entry: EntryWithoutId): EntryColumns => {
    const base = {
        type: entry.type,
        description: entry.description,
        date: entry.date,
        specialist: entry.specialist,
        healthCheckRating: null,
        employerName: null,
        sickLeaveStartDate: null,
        sickLeaveEndDate: null,
        dischargeDate: null,
        dischargeCriteria: null,
    };

    switch (entry.type) {
        case 'HealthCheck':
            return { ...base, healthCheckRating: entry.healthCheckRating };
        case 'OccupationalHealthcare':
            return {
                ...base,
                employerName: entry.employerName,
                sickLeaveStartDate: entry.sickLeave?.startDate ?? null,
                sickLeaveEndDate: entry.sickLeave?.endDate ?? null,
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

// The CHECK constraints guarantee these columns are present for their entry
// type; this guard turns a violated assumption into a clear error.
const required = <T>(value: T | null, column: string, entryId: string): T => {
    if (value === null) {
        throw new Error(`Entry ${entryId} is missing required column ${column}`);
    }
    return value;
};

const toHealthCheckRating = (value: number, entryId: string): HealthCheckRating => {
    const rating = Object.values(HealthCheckRating).find(r => r === value);
    if (rating === undefined) {
        throw new Error(`Entry ${entryId} has an invalid health check rating: ${value}`);
    }
    return rating;
};

export const toEntry = (
    row: EntryRow,
    diagnosisCodes: string[],
    author: EntryAuthor | null,
): EntryWithAuthor => {
    const base = {
        id: row.id,
        description: row.description,
        date: row.date,
        specialist: row.specialist,
        ...(diagnosisCodes.length > 0 && { diagnosisCodes }),
        createdBy: author,
    };

    switch (row.type) {
        case 'HealthCheck':
            return {
                ...base,
                type: 'HealthCheck',
                healthCheckRating: toHealthCheckRating(
                    required(row.healthCheckRating, 'health_check_rating', row.id),
                    row.id,
                ),
            };
        case 'OccupationalHealthcare':
            return {
                ...base,
                type: 'OccupationalHealthcare',
                employerName: required(row.employerName, 'employer_name', row.id),
                ...(row.sickLeaveStartDate && row.sickLeaveEndDate && {
                    sickLeave: { startDate: row.sickLeaveStartDate, endDate: row.sickLeaveEndDate },
                }),
            };
        case 'Hospital':
            return {
                ...base,
                type: 'Hospital',
                discharge: {
                    date: required(row.dischargeDate, 'discharge_date', row.id),
                    criteria: required(row.dischargeCriteria, 'discharge_criteria', row.id),
                },
            };
        default: {
            const unhandled: never = row.type;
            throw new Error(`Unhandled entry type: ${String(unhandled)}`);
        }
    }
};
