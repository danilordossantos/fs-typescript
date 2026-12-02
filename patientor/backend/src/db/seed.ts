// CLI entry point: npm run db:seed. The seeding logic lives in seeder.ts,
// so POST /api/testing/reset can reuse it.
import { seedDatabase } from './seeder.ts';

const seed = async () => {
    const result = await seedDatabase();

    const summary = (label: string, { inserted, total }: { inserted: number, total: number }) =>
        `${label}: ${inserted} inserted, ${total - inserted} already present`;

    console.log([
        'Seed finished.',
        summary('diagnoses', result.diagnoses),
        summary('patients', result.patients),
        summary('entries', result.entries),
        summary('entry diagnoses', result.entryDiagnoses),
    ].join('\n'));
};

seed().catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
});
