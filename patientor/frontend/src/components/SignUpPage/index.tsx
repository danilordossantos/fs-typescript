import { SyntheticEvent, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, Link, Paper, TextField, Typography } from '@mui/material';

import loginService from "../../services/login";
import userService from "../../services/users";
import { LoggedUser } from "../../types";
import { getErrorMessage } from "../../utils";

interface Props {
  onLogin: (user: LoggedUser) => void;
}

// Same rule as the backend's UsernameSchema.
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
const MIN_PASSWORD_LENGTH = 8;

const SignUpPage = ({ onLogin }: Props) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [usernameError, setUsernameError] = useState<string>();
  // True only after the backend confirmed the current username is free.
  const [usernameAvailable, setUsernameAvailable] = useState(false);
  // Latest typed value, so a slow availability response for an older value is ignored.
  const latestUsername = useRef('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const passwordTooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;
  const passwordsDiffer = passwordConfirmation.length > 0 && password !== passwordConfirmation;

  // Checked when the username field loses focus, so the user learns early that a name is taken.
  const checkUsername = async () => {
    const trimmed = username.trim();
    setUsernameAvailable(false);
    if (trimmed === '') {
      setUsernameError(undefined);
      return;
    }
    if (!USERNAME_PATTERN.test(trimmed)) {
      setUsernameError('3-20 characters: letters, numbers and underscores only');
      return;
    }
    try {
      const result = await userService.checkAvailability(trimmed);
      if (latestUsername.current.trim() !== trimmed) {
        return;
      }
      if (result.available) {
        setUsernameError(undefined);
        setUsernameAvailable(true);
      } else {
        setUsernameError(result.reason === 'taken' ? 'This username is already taken' : 'This username is reserved');
      }
    } catch {
      // The backend validates again on submit, so a failed check is not an error here.
      setUsernameError(undefined);
    }
  };

  const handleSignUp = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (password !== passwordConfirmation) {
      setError('Passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      await userService.signUp({ username, email, password });
      // Log the new user in right away.
      const user = await loginService.login({ email, password });
      onLogin(user);
    } catch (e: unknown) {
      setError(getErrorMessage(e));
      setSubmitting(false);
    }
  };

  return (
    <Paper variant="outlined" sx={{ maxWidth: 420, mx: 'auto', p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Sign up
      </Typography>
      {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
      <Box component="form" onSubmit={(event) => void handleSignUp(event)}>
        <TextField
          label="Username"
          autoComplete="username"
          fullWidth
          margin="dense"
          required
          value={username}
          onChange={({ target }) => {
            setUsername(target.value);
            latestUsername.current = target.value;
            setUsernameError(undefined);
            setUsernameAvailable(false);
          }}
          onBlur={() => void checkUsername()}
          error={usernameError !== undefined}
          color={usernameAvailable ? 'success' : 'primary'}
          helperText={usernameError
            ?? (usernameAvailable ? 'Username available' : 'Letters, numbers and underscores (3-20 characters)')}
          slotProps={{
            formHelperText: { sx: usernameAvailable ? { color: 'success.main' } : undefined },
          }}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          fullWidth
          margin="dense"
          required
          value={email}
          onChange={({ target }) => setEmail(target.value)}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          fullWidth
          margin="dense"
          required
          value={password}
          onChange={({ target }) => setPassword(target.value)}
          error={passwordTooShort}
          helperText={`At least ${MIN_PASSWORD_LENGTH} characters`}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          fullWidth
          margin="dense"
          required
          value={passwordConfirmation}
          onChange={({ target }) => setPasswordConfirmation(target.value)}
          error={passwordsDiffer}
          helperText={passwordsDiffer ? 'Passwords do not match' : ' '}
        />
        <Button
          type="submit"
          variant="contained"
          fullWidth
          sx={{ mt: 2 }}
          disabled={submitting || usernameError !== undefined || passwordTooShort || passwordsDiffer}
        >
          Sign up
        </Button>
      </Box>
      <Typography variant="body2" sx={{ mt: 2 }}>
        Already have an account? <Link component={RouterLink} to="/login">Log in</Link>
      </Typography>
    </Paper>
  );
};

export default SignUpPage;
