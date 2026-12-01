import bcrypt from 'bcryptjs';
import { asc, count, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { entries, users } from '../db/schema.ts';
import { getPgError, PG_FOREIGN_KEY_VIOLATION, PG_UNIQUE_VIOLATION } from '../db/pgError.ts';
import { HttpError } from '../errors.ts';
import { isReservedUsername } from '../constants.ts';
import { Role, type CreatedUser, type NewUser, type UserListItem, type UsernameAvailability } from '../types.ts';

const SALT_ROUNDS = 10;

const findById = async (id: string) => {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
};

// Emails are stored lowercase; lower() also matches rows stored before that rule.
const findByEmail = async (email: string) => {
    const [user] = await db.select().from(users).where(eq(sql`lower(${users.email})`, email.toLowerCase()));
    return user;
};

const isUsernameTaken = async (username: string): Promise<boolean> => {
    const rows = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(sql`lower(${users.username})`, username.toLowerCase()));
    return rows.length > 0;
};

const isEmailTaken = async (email: string): Promise<boolean> => (await findByEmail(email)) !== undefined;

// Expects a username that already passed UsernameSchema.
const checkUsernameAvailability = async (username: string): Promise<UsernameAvailability> => {
    if (isReservedUsername(username)) {
        return { available: false, reason: 'reserved' };
    }
    if (await isUsernameTaken(username)) {
        return { available: false, reason: 'taken' };
    }
    return { available: true };
};

// Used by public sign-up and by admins creating users: always creates role 'user'
// and never allows a reserved username.
const createUser = async ({ username, email, password }: NewUser): Promise<CreatedUser> => {
    if (isReservedUsername(username)) {
        throw new HttpError(400, `username "${username}" is reserved`);
    }
    if (await isUsernameTaken(username)) {
        throw new HttpError(409, 'username already taken');
    }
    if (await isEmailTaken(email)) {
        throw new HttpError(409, 'email already in use');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    try {
        const [created] = await db
            .insert(users)
            .values({ username, email, passwordHash, role: Role.User })
            .returning({ id: users.id, username: users.username, role: users.role, createdAt: users.createdAt });
        return { ...created, createdAt: created.createdAt.toISOString() };
    } catch (error: unknown) {
        // Another request may have taken the username/email between the checks and the insert.
        const pgError = getPgError(error);
        if (pgError?.code === PG_UNIQUE_VIOLATION) {
            const message = pgError.constraint === 'users_email_lower_idx'
                ? 'email already in use'
                : 'username already taken';
            throw new HttpError(409, message);
        }
        throw error;
    }
};

// Explicit field list so the password hash is never returned.
const toListItem = (user: typeof users.$inferSelect): UserListItem => ({
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    disabled: user.disabled,
    createdAt: user.createdAt.toISOString(),
});

const listUsers = async (): Promise<UserListItem[]> => {
    const rows = await db.select().from(users).orderBy(asc(users.username));
    return rows.map(toListItem);
};

const setDisabled = async (actingUserId: string, targetId: string, disabled: boolean): Promise<UserListItem> => {
    if (actingUserId === targetId) {
        throw new HttpError(400, 'you cannot disable or enable your own account');
    }
    const [updated] = await db.update(users).set({ disabled }).where(eq(users.id, targetId)).returning();
    if (!updated) {
        throw new HttpError(404, 'user not found');
    }
    return toListItem(updated);
};

const HAS_ENTRIES_MESSAGE = 'user has created entries and cannot be deleted; disable the account instead';

const deleteUser = async (actingUserId: string, targetId: string): Promise<void> => {
    if (actingUserId === targetId) {
        throw new HttpError(400, 'you cannot delete your own account');
    }
    if (!(await findById(targetId))) {
        throw new HttpError(404, 'user not found');
    }

    const [{ entryCount }] = await db
        .select({ entryCount: count() })
        .from(entries)
        .where(eq(entries.createdBy, targetId));
    if (entryCount > 0) {
        throw new HttpError(409, HAS_ENTRIES_MESSAGE);
    }

    try {
        await db.delete(users).where(eq(users.id, targetId));
    } catch (error: unknown) {
        // ON DELETE RESTRICT: an entry was created between the count and the delete.
        if (getPgError(error)?.code === PG_FOREIGN_KEY_VIOLATION) {
            throw new HttpError(409, HAS_ENTRIES_MESSAGE);
        }
        throw error;
    }
};

export default {
    findById,
    findByEmail,
    checkUsernameAvailability,
    createUser,
    listUsers,
    setDisabled,
    deleteUser,
};
