import { Diagnosis } from '../types';
import apiClient from './apiClient';

const getAll = async () => {
    const { data } = await apiClient.get<Diagnosis[]>('/diagnoses');
    return data;
};

export default { getAll };
