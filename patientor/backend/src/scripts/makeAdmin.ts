// Promotes an existing user to admin and optionally changes their username.
// This is the only way to assign a reserved username such as "admin".
//
// Usage: npm run make-admin -- <email> [--username <username>]
import { parseArgs } from 'node:util';
import { and, eq, ne, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { Role, UsernameSchema } from '../types.ts';

const USAGE = 'Usage: npm run make-admin -- <email> [--username <username>]';

const fail = (message: string): never => {
    console.error(message);
    process.exit(1);
};

const main = async () => {
    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: { username: { type: 'string' } },
    });

    if (positionals.length !== 1) {
        fail(USAGE);
    }
    const email = positionals[0].trim().toLowerCase();

    const [user] = await db.select().from(users).where(eq(sql`lower(${users.email})`, email));
    if (!user) {
        return fail(`No user found with email ${email}`);
    }

    const changes: Partial<typeof users.$inferInsert> = { role: Role.Admin };

    if (values.username !== undefined) {
        // Reserved names are allowed here on purpose; only the format is checked.
        const parsed = UsernameSchema.safeParse(values.username);
        if (!parsed.success) {
            return fail(parsed.error.issues.map(issue => issue.message).join('; '));
        }
        const username = parsed.data;

        const [owner] = await db
            .select({ id: users.id })
            .from(users)
            .where(and(eq(sql`lower(${users.username})`, username), ne(users.id, user.id)));
        if (owner) {
            return fail(`Username "${username}" is already used by another account`);
        }
        changes.username = username;
    }

    const [updated] = await db
        .update(users)
        .set(changes)
        .where(eq(users.id, user.id))
        .returning({ username: users.username, role: users.role });

    console.log(`User ${email} is now "${updated.username}" with role "${updated.role}".`);
};

main().catch((error: unknown) => {
    console.error('make-admin failed:', error);
    process.exit(1);
});
