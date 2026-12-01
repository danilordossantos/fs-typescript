import axios from 'axios';
import { LoggedUser, LoginCredentials } from '../types';
import { apiBaseUrl } from '../constants';

const login = async (credentials: LoginCredentials) => {
  const { data } = await axios.post<LoggedUser>(`${apiBaseUrl}/login`, credentials);
  return data;
};

export default { login };
