import { defineConfig } from 'drizzle-kit';

// DATABASE_URL is only needed by commands that connect to the database
// (`npm run db:migrate`), which load it with `node --env-file=.env`.
// `drizzle-kit generate` works without it.
export default defineConfig({
    schema: './src/db/schema.ts',
    out: './drizzle',
    dialect: 'postgresql',
    dbCredentials: {
        url: process.env.DATABASE_URL ?? '',
    },
});
