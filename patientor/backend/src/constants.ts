// Usernames that cannot be chosen at sign-up or by an admin creating a user
// (compared case-insensitively). Only the make-admin script can assign one.
export const RESERVED_USERNAMES: readonly string[] = ['admin', 'administrator', 'root', 'system', 'support'];

export const isReservedUsername = (username: string): boolean =>
    RESERVED_USERNAMES.includes(username.toLowerCase());
