import { sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { seedDatabase, type SeedSummary } from '../db/seeder.ts';

// Empties every table (users included) and inserts the sample patients,
// entries and diagnoses again. Only reachable through the testing routes.
const resetDatabase = async (): Promise<SeedSummary> => {
    // One statement, so the tables are emptied together; CASCADE covers the foreign keys.
    await db.execute(sql`TRUNCATE TABLE entry_diagnoses, entries, patients, diagnoses, users CASCADE`);
    return seedDatabase();
};

export default { resetDatabase };
