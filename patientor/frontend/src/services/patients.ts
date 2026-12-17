import { EntryWithAuthor, EntryWithoutId, Patient, PatientFormValues, PatientListItem } from "../types";
import apiClient from "./apiClient";

const getAll = async () => {
  const { data } = await apiClient.get<PatientListItem[]>('/patients');
  return data;
};

const getPatient = async (id: string) => {
  const { data } = await apiClient.get<Patient>(`/patients/${id}`);
  return data;
};

const create = async (object: PatientFormValues) => {
  const { data } = await apiClient.post<Patient>('/patients', object);
  return data;
};

const update = async (id: string, object: PatientFormValues) => {
  const { data } = await apiClient.put<Patient>(`/patients/${id}`, object);
  return data;
};

const remove = async (id: string) => {
  await apiClient.delete(`/patients/${id}`);
};

const addEntry = async (id: string, entry: EntryWithoutId) => {
  const { data } = await apiClient.post<EntryWithAuthor>(`/patients/${id}/entries`, entry);
  return data;
};

const updateEntry = async (id: string, entryId: string, entry: EntryWithoutId) => {
  const { data } = await apiClient.put<EntryWithAuthor>(`/patients/${id}/entries/${entryId}`, entry);
  return data;
};

const removeEntry = async (id: string, entryId: string) => {
  await apiClient.delete(`/patients/${id}/entries/${entryId}`);
};

export default {
  getAll, create, getPatient, update, remove, addEntry, updateEntry, removeEntry
};
