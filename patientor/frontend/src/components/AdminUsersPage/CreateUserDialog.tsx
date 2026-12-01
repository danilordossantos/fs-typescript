import { SyntheticEvent, useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, TextField } from '@mui/material';

import userService from "../../services/users";
import { CreatedUser } from "../../types";
import { getErrorMessage } from "../../utils";
import { MIN_PASSWORD_LENGTH, USERNAME_RULES } from "../../constants";

interface Props {
  open: boolean;
  onClose: () => void;
  // Called with the created user and the email typed in the form (not returned by the backend).
  onCreated: (user: CreatedUser, email: string) => void;
}

// Admin form to create a regular user (the backend always assigns role "user").
// Rendered only while open, so its fields start empty every time.
const CreateUserDialog = ({ open, onClose, onCreated }: Props) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const passwordTooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const created = await userService.signUp({ username, email, password });
      onCreated(created, email.trim().toLowerCase());
    } catch (e: unknown) {
      setError(getErrorMessage(e));
      setSubmitting(false);
    }
  };

  return (
    <Dialog fullWidth open={open} onClose={onClose}>
      <form onSubmit={(event) => void handleSubmit(event)}>
        <DialogTitle>Create user</DialogTitle>
        <Divider />
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
          <TextField
            label="Username"
            fullWidth
            margin="dense"
            required
            autoComplete="off"
            value={username}
            onChange={({ target }) => setUsername(target.value)}
            helperText={USERNAME_RULES}
          />
          <TextField
            label="Email"
            type="email"
            fullWidth
            margin="dense"
            required
            autoComplete="off"
            value={email}
            onChange={({ target }) => setEmail(target.value)}
          />
          <TextField
            label="Initial password"
            type="password"
            fullWidth
            margin="dense"
            required
            autoComplete="new-password"
            value={password}
            onChange={({ target }) => setPassword(target.value)}
            error={passwordTooShort}
            helperText={`At least ${MIN_PASSWORD_LENGTH} characters`}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={submitting || passwordTooShort}>
            Create
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default CreateUserDialog;
