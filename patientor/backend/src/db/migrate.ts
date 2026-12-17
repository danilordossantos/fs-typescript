// Production migrations (Fly.io release_command: npm run db:migrate:prod).
// Uses drizzle-orm's programmatic migrator, so drizzle-kit can stay a
// devDependency. DATABASE_URL comes from the environment (Fly secrets).
//
// The app itself uses neon-http, but its migrator runs every statement as a
// separate request with no transaction: a migration failing halfway would leave
// the schema half-applied. This script opens a WebSocket Pool instead
// (neon-serverless, the same driver `drizzle-kit migrate` uses), whose migrator
// applies all pending migrations in a single transaction. Node 22+ has a global
// WebSocket, so no `ws` package is needed.
//
// The journal lives in the same table as `drizzle-kit migrate`
// (drizzle.__drizzle_migrations), so migrations already applied with
// `npm run db:migrate` are recognised and skipped.
import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { migrate } from 'drizzle-orm/neon-serverless/migrator';

// Relative to the working directory, like `out` in drizzle.config.ts:
// npm scripts always run from the backend folder (/app in the container).
const MIGRATIONS_FOLDER = './drizzle';

const run = async () => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
        throw new Error('DATABASE_URL environment variable is not set');
    }

    const pool = new Pool({ connectionString: databaseUrl });
    try {
        console.log(`Running migrations from ${MIGRATIONS_FOLDER}...`);
        await migrate(drizzle({ client: pool }), { migrationsFolder: MIGRATIONS_FOLDER });
        console.log('Migrations finished.');
    } finally {
        await pool.end();
    }
};

run().catch((error: unknown) => {
    console.error('Migrations failed:', error);
    process.exit(1);
});
