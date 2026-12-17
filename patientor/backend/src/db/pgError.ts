// Drizzle wraps driver errors (DrizzleQueryError.cause); walk the cause chain
// to find the PostgreSQL error code and constraint name.
interface PgErrorInfo {
    code?: string;
    constraint?: string;
}

export const getPgError = (error: unknown): PgErrorInfo | undefined => {
    let current: unknown = error;
    for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
        if ('code' in current && typeof current.code === 'string' && /^[0-9A-Z]{5}$/.test(current.code)) {
            const constraint = 'constraint' in current && typeof current.constraint === 'string'
                ? current.constraint
                : undefined;
            return { code: current.code, constraint };
        }
        current = current.cause;
    }
    return undefined;
};

export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';
