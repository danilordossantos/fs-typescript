import path from 'node:path';

const SECRET = process.env.SECRET;

if (!SECRET) {
    throw new Error('SECRET environment variable is not set');
}

// Tokens expire after one hour; the frontend sends the user back to login on 401.
const TOKEN_EXPIRES_IN_SECONDS = 60 * 60;

// Read on every call (not cached at startup), so the testing routes check the
// environment again on each request.
const isTestEnvironment = (): boolean => process.env.NODE_ENV === 'test';

// Folder with the built frontend (set in the Dockerfile). When unset, as in
// development and tests, the backend only serves the API.
// Resolved to an absolute path, which res.sendFile requires.
const FRONTEND_DIST = process.env.FRONTEND_DIST
    ? path.resolve(process.env.FRONTEND_DIST)
    : undefined;

export default { SECRET, TOKEN_EXPIRES_IN_SECONDS, isTestEnvironment, FRONTEND_DIST };
