// Promotes an existing user to admin and optionally changes their username.
// This is the only way to assign a reserved username such as "admin".
// The logic lives in userService.promoteToAdmin (shared with the test-only
// POST /api/testing/make-admin route).
//
// Usage: npm run make-admin -- <email> [--username <username>]
//        npm run make-admin:prod -- <email> [...]  (production: reads the environment, no .env)
import { parseArgs } from 'node:util';
import userService from '../services/userService.ts';
import { HttpError } from '../errors.ts';
import { UsernameSchema } from '../types.ts';

const USAGE = 'Usage: npm run make-admin[:prod] -- <email> [--username <username>]';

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

    let username: string | undefined;
    if (values.username !== undefined) {
        // Reserved names are allowed here on purpose; only the format is checked.
        const parsed = UsernameSchema.safeParse(values.username);
        if (!parsed.success) {
            return fail(parsed.error.issues.map(issue => issue.message).join('; '));
        }
        username = parsed.data;
    }

    const updated = await userService.promoteToAdmin(email, username);
    console.log(`User ${email} is now "${updated.username}" with role "${updated.role}".`);
};

main().catch((error: unknown) => {
    if (error instanceof HttpError) {
        fail(error.message);
    }
    console.error('make-admin failed:', error);
    process.exit(1);
});
