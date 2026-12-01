import axios from 'axios';
import { SignUpValues, UsernameAvailability } from '../types';
import { apiBaseUrl } from '../constants';

const signUp = async (values: SignUpValues) => {
  const { data } = await axios.post<{ id: string, username: string }>(`${apiBaseUrl}/users`, values);
  return data;
};

const checkAvailability = async (username: string) => {
  const { data } = await axios.get<UsernameAvailability>(
    `${apiBaseUrl}/users/availability`,
    { params: { username } }
  );
  return data;
};

export default { signUp, checkAvailability };
