// Holds the JWT of the logged-in user (Full Stack Open part 5 pattern).
let token: string | null = null;

export const setToken = (newToken: string | null) => {
  token = newToken === null ? null : `Bearer ${newToken}`;
};

// Request config that sends the token in the Authorization header.
export const authConfig = () => ({
  headers: token === null ? {} : { Authorization: token },
});
