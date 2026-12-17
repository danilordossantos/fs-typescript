import { useEffect, useState } from "react";
import {
  Alert, AlertTitle, Box, Button, Chip, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography
} from '@mui/material';

import userService from "../../services/users";
import { CreatedUser, LoadStatus, LoggedUser, UserListItem } from "../../types";
import { getErrorMessage, getErrorStatus } from "../../utils";
import ConfirmDialog from "../ConfirmDialog";
import CreateUserDialog from "./CreateUserDialog";

interface Props {
  // The logged-in admin; their own row cannot be disabled or deleted.
  currentUser: LoggedUser;
}

// The action waiting for confirmation in the dialog.
type PendingAction =
  | { kind: 'toggle', user: UserListItem }
  | { kind: 'delete', user: UserListItem };

const byUsername = (a: UserListItem, b: UserListItem) => a.username.localeCompare(b.username);

const formatDate = (iso: string) => new Date(iso).toLocaleDateString();

const confirmText = (action: PendingAction) => {
  const { username, disabled } = action.user;
  if (action.kind === 'delete') {
    return {
      title: 'Delete user?',
      message: `${username} will be permanently deleted. Users who created entries cannot be deleted; disable them instead.`,
      label: 'Delete',
      color: 'error' as const,
    };
  }
  return disabled
    ? {
      title: 'Enable user?',
      message: `${username} will be able to log in again.`,
      label: 'Enable',
      color: 'primary' as const,
    }
    : {
      title: 'Disable user?',
      message: `${username} will be logged out on their next request and will not be able to log in.`,
      label: 'Disable',
      color: 'error' as const,
    };
};

const AdminUsersPage = ({ currentUser }: Props) => {
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [status, setStatus] = useState<LoadStatus>({ state: 'loading' });
  const [reloadCount, setReloadCount] = useState(0);
  // Error of the last disable/enable/delete action.
  const [actionError, setActionError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  // Kept after the dialog closes so its text does not vanish during the closing animation.
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    let ignore = false;
    const fetchUsers = async () => {
      try {
        const data = await userService.getAll();
        if (!ignore) {
          setUsers(data);
          setStatus({ state: 'loaded' });
        }
      } catch (error: unknown) {
        // 401 ends the session globally (apiClient), so there is nothing to show.
        if (!ignore && getErrorStatus(error) !== 401) {
          setStatus({ state: 'error', message: getErrorMessage(error) });
        }
      }
    };
    void fetchUsers();
    return () => {
      ignore = true;
    };
  }, [reloadCount]);

  const retry = () => {
    setStatus({ state: 'loading' });
    setReloadCount(count => count + 1);
  };

  const runPendingAction = async () => {
    if (!pending) {
      return;
    }
    const action = pending;
    setConfirmOpen(false);
    setNotice(undefined);
    try {
      if (action.kind === 'toggle') {
        const updated = await userService.setDisabled(action.user.id, !action.user.disabled);
        setUsers(users.map(u => (u.id === updated.id ? updated : u)));
        setNotice(`${updated.username} was ${updated.disabled ? 'disabled' : 'enabled'}.`);
      } else {
        await userService.remove(action.user.id);
        setUsers(users.filter(u => u.id !== action.user.id));
        setNotice(`${action.user.username} was deleted.`);
      }
      setActionError(undefined);
    } catch (error: unknown) {
      // e.g. 409 "user has created entries and cannot be deleted; disable the account instead"
      setActionError(getErrorMessage(error));
    }
  };

  const handleCreated = (created: CreatedUser, email: string) => {
    const newUser: UserListItem = { ...created, email, disabled: false };
    setUsers(users.concat(newUser).sort(byUsername));
    setCreateOpen(false);
    setActionError(undefined);
    setNotice(`${created.username} was created.`);
  };

  const askConfirmation = (action: PendingAction) => {
    setPending(action);
    setConfirmOpen(true);
  };

  const confirm = pending ? confirmText(pending) : null;

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" sx={{ flexGrow: 1 }}>Users</Typography>
        {status.state === 'loaded' && (
          <Button variant="contained" onClick={() => setCreateOpen(true)}>Create user</Button>
        )}
      </Box>

      {status.state === 'loading' && <Typography variant="body1">Loading users...</Typography>}
      {status.state === 'error' && (
        <Alert
          severity="error"
          action={<Button color="inherit" size="small" onClick={retry}>Try again</Button>}
        >
          <AlertTitle>Could not load the user list</AlertTitle>
          {status.message}
        </Alert>
      )}

      {actionError && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError(undefined)}>{actionError}</Alert>
      )}
      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(undefined)}>{notice}</Alert>
      )}

      {status.state === 'loaded' && (
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Username</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Created</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map(user => {
              const isSelf = user.id === currentUser.id;
              // A span keeps the tooltip working on disabled buttons.
              const selfHint = isSelf ? 'You cannot change your own account' : '';
              return (
                <TableRow key={user.id}>
                  <TableCell>{user.username}{isSelf && ' (you)'}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={user.role}
                      color={user.role === 'admin' ? 'secondary' : 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={user.disabled ? 'Disabled' : 'Active'}
                      color={user.disabled ? 'warning' : 'success'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>{formatDate(user.createdAt)}</TableCell>
                  <TableCell align="right">
                    <Tooltip title={selfHint}>
                      <span>
                        <Button
                          size="small"
                          disabled={isSelf}
                          onClick={() => askConfirmation({ kind: 'toggle', user })}
                        >
                          {user.disabled ? 'Enable' : 'Disable'}
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          disabled={isSelf}
                          onClick={() => askConfirmation({ kind: 'delete', user })}
                        >
                          Delete
                        </Button>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        confirmLabel={confirm?.label}
        confirmColor={confirm?.color}
        onConfirm={() => void runPendingAction()}
        onCancel={() => setConfirmOpen(false)}
      />
      {createOpen && (
        <CreateUserDialog open onClose={() => setCreateOpen(false)} onCreated={handleCreated} />
      )}
    </>
  );
};

export default AdminUsersPage;
