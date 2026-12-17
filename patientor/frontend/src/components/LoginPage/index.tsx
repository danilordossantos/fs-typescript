import { SyntheticEvent, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, Link, Paper, TextField, Typography } from '@mui/material';

import loginService from "../../services/login";
import { LoggedUser } from "../../types";
import { getErrorMessage } from "../../utils";

interface Props {
  onLogin: (user: LoggedUser) => void;
  // Why the user was sent back here, e.g. an expired session.
  notice?: string;
}

const LoginPage = ({ onLogin, notice }: Props) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (event: SyntheticEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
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
        Log in
      </Typography>
      {notice && !error && <Alert severity="info" sx={{ mb: 1 }}>{notice}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
      <Box component="form" onSubmit={(event) => void handleLogin(event)}>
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
          autoComplete="current-password"
          fullWidth
          margin="dense"
          required
          value={password}
          onChange={({ target }) => setPassword(target.value)}
        />
        <Button type="submit" variant="contained" fullWidth sx={{ mt: 2 }} disabled={submitting}>
          Log in
        </Button>
      </Box>
      <Typography variant="body2" sx={{ mt: 2 }}>
        No account yet? <Link component={RouterLink} to="/signup">Sign up</Link>
      </Typography>
    </Paper>
  );
};

export default LoginPage;
