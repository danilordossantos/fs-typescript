const SECRET = process.env.SECRET;

if (!SECRET) {
    throw new Error('SECRET environment variable is not set');
}

// Tokens expire after one hour; the frontend sends the user back to login on 401.
const TOKEN_EXPIRES_IN_SECONDS = 60 * 60;

export default { SECRET, TOKEN_EXPIRES_IN_SECONDS };
