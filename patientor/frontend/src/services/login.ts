import { LoggedUser, LoginCredentials } from '../types';
import apiClient from './apiClient';

const login = async (credentials: LoginCredentials) => {
  const { data } = await apiClient.post<LoggedUser>('/login', credentials);
  return data;
};

export default { login };
