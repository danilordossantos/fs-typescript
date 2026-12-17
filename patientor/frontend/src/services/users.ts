import { CreatedUser, SignUpValues, UserListItem, UsernameAvailability } from '../types';
import apiClient from './apiClient';

// Public sign-up; admins use the same endpoint to create users (always role "user").
const signUp = async (values: SignUpValues) => {
  const { data } = await apiClient.post<CreatedUser>('/users', values);
  return data;
};

// The signal lets the sign-up page abort a check that is no longer needed.
const checkAvailability = async (username: string, signal?: AbortSignal) => {
  const { data } = await apiClient.get<UsernameAvailability>('/users/availability', { params: { username }, signal });
  return data;
};

// ---------- Admin only ----------

const getAll = async () => {
  const { data } = await apiClient.get<UserListItem[]>('/users');
  return data;
};

const setDisabled = async (id: string, disabled: boolean) => {
  const { data } = await apiClient.patch<UserListItem>(`/users/${id}`, { disabled });
  return data;
};

const remove = async (id: string) => {
  await apiClient.delete(`/users/${id}`);
};

export default { signUp, checkAvailability, getAll, setDisabled, remove };
