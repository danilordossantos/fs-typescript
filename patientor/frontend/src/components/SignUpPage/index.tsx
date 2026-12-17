import { SyntheticEvent, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, Link, Paper, TextField, Typography } from '@mui/material';

import loginService from "../../services/login";
import userService from "../../services/users";
import { LoggedUser } from "../../types";
import { getErrorMessage } from "../../utils";
import { MIN_PASSWORD_LENGTH, USERNAME_PATTERN, USERNAME_RULES } from "../../constants";

interface Props {
  onLogin: (user: LoggedUser) => void;
}

// Wait this long after the last keystroke before checking the username.
const USERNAME_CHECK_DELAY_MS = 400;

const SignUpPage = ({ onLogin }: Props) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [usernameError, setUsernameError] = useState<string>();
  // True only after the backend confirmed the current username is free.
  const [usernameAvailable, setUsernameAvailable] = useState(false);
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const passwordTooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;
  const passwordsDiffer = passwordConfirmation.length > 0 && password !== passwordConfirmation;

  // Checked while the user types, debounced: each change cancels the pending
  // check (and aborts its request), so only the latest value is ever shown.
  // State is only set inside the timer and the request callbacks, never
  // synchronously in the effect; onChange clears the previous result.
  useEffect(() => {
    const trimmed = username.trim();
    if (trimmed === '') {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      if (!USERNAME_PATTERN.test(trimmed)) {
        setUsernameError('3-20 characters: letters, numbers and underscores only');
        return;
      }
      userService.checkAvailability(trimmed, controller.signal)
        .then(result => {
          if (result.available) {
            setUsernameAvailable(true);
          } else {
            setUsernameError(result.reason === 'taken' ? 'This username is already taken' : 'This username is reserved');
          }
        })
        .catch(() => {
          // Aborted (the value changed) or failed: the backend validates again
          // on submit, so a failed check is not shown as an error.
        });
    }, USERNAME_CHECK_DELAY_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [username]);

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
            setUsernameError(undefined);
            setUsernameAvailable(false);
          }}
          error={usernameError !== undefined}
          color={usernameAvailable ? 'success' : 'primary'}
          helperText={usernameError
            ?? (usernameAvailable ? 'Username available' : USERNAME_RULES)}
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
