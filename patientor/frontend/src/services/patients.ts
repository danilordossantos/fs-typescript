import axios from "axios";
import { EntryWithAuthor, EntryWithoutId, NonSensitivePatient, Patient, PatientFormValues } from "../types";
import { authConfig } from "./token";

import { apiBaseUrl } from "../constants";

const getAll = async () => {
  const { data } = await axios.get<NonSensitivePatient[]>(
    `${apiBaseUrl}/patients`,
    authConfig()
  );

  return data;
};

const getPatient = async (id: string) => {
  const { data } = await axios.get<Patient>(
    `${apiBaseUrl}/patients/${id}`,
    authConfig()
  );

  return data;
};

const create = async (object: PatientFormValues) => {
  const { data } = await axios.post<Patient>(
    `${apiBaseUrl}/patients`,
    object,
    authConfig()
  );

  return data;
};

const update = async (id: string, object: PatientFormValues) => {
  const { data } = await axios.put<Patient>(
    `${apiBaseUrl}/patients/${id}`,
    object,
    authConfig()
  );

  return data;
};

const remove = async (id: string) => {
  await axios.delete(`${apiBaseUrl}/patients/${id}`, authConfig());
};

const addEntry = async (id: string, entry: EntryWithoutId) => {
  const { data } = await axios.post<EntryWithAuthor>(
    `${apiBaseUrl}/patients/${id}/entries`,
    entry,
    authConfig()
  );

  return data;
};

const updateEntry = async (id: string, entryId: string, entry: EntryWithoutId) => {
  const { data } = await axios.put<EntryWithAuthor>(
    `${apiBaseUrl}/patients/${id}/entries/${entryId}`,
    entry,
    authConfig()
  );

  return data;
};

const removeEntry = async (id: string, entryId: string) => {
  await axios.delete(`${apiBaseUrl}/patients/${id}/entries/${entryId}`, authConfig());
};

export default {
  getAll, create, getPatient, update, remove, addEntry, updateEntry, removeEntry
};
