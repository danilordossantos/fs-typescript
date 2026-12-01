import axios from 'axios';
import { Diagnosis } from '../types';
import { authConfig } from './token';

import { apiBaseUrl } from '../constants';

const getAll = async () => {
    const { data } = await axios.get<Diagnosis[]>(
        `${apiBaseUrl}/diagnoses`,
        authConfig()
    );

    return data;
};

export default { getAll };
