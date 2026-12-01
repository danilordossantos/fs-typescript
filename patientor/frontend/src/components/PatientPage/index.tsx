import { useNavigate, useParams } from "react-router-dom";
import patientService from '../../services/patients';
import { Diagnosis, EntryWithAuthor, EntryWithoutId, Gender, LoggedUser, Patient, PatientFormValues } from "../../types";
import { useEffect, useState } from "react";
import MaleIcon from '@mui/icons-material/Male';
import FemaleIcon from '@mui/icons-material/Female';
import TransgenderIcon from '@mui/icons-material/Transgender';
import { assertNever, getErrorMessage } from "../../utils";
import EntryDetails from "../EntryDetails";
import AddEntryForm from "../AddEntryForm";
import AddPatientModal from "../AddPatientModal";
import ConfirmDialog from "../ConfirmDialog";
import { Alert, Box, Button, Typography } from "@mui/material";

interface Props {
    diagnoses: Diagnosis[];
    user: LoggedUser;
    onPatientUpdated: (patient: Patient) => void;
    onPatientDeleted: (id: string) => void;
}

// The entry form is either closed, adding a new entry or editing an existing one.
type EntryFormState =
    | { mode: 'closed' }
    | { mode: 'add' }
    | { mode: 'edit', entry: EntryWithAuthor };

// What the confirmation dialog is about to delete.
type DeleteTarget =
    | { kind: 'patient' }
    | { kind: 'entry', entry: EntryWithAuthor };

const GenderIcon = ({ gender }: { gender: Gender }) => {
    switch (gender) {
        case Gender.Male:
            return <MaleIcon />;
        case Gender.Female:
            return <FemaleIcon />;
        case Gender.Other:
            return <TransgenderIcon />;
        default:
            return assertNever(gender);
    }
};

const toFormValues = ({ name, occupation, gender, ssn, dateOfBirth }: Patient): PatientFormValues =>
    ({ name, occupation, gender, ssn, dateOfBirth });

const PatientPage = ({ diagnoses, user, onPatientUpdated, onPatientDeleted }: Props) => {
    const [patient, setPatient] = useState<Patient>();
    const [errorMessage, setErrorMessage] = useState('');
    const [entryForm, setEntryForm] = useState<EntryFormState>({ mode: 'closed' });
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editError, setEditError] = useState<string>();
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
    const params = useParams();
    const navigate = useNavigate();
    const isAdmin = user.role === 'admin';

    useEffect(() => {
        const fetchPatientPage = async () => {
            if (params.id) {
                const patient = await patientService.getPatient(params.id);
                setPatient(patient);
            }
        };
        void fetchPatientPage();
    }, [params.id]);

    const submitEntry = async (entry: EntryWithoutId): Promise<boolean> => {
        if (!patient) {
            return false;
        }

        try {
            if (entryForm.mode === 'edit') {
                const updated = await patientService.updateEntry(patient.id, entryForm.entry.id, entry);
                setPatient({ ...patient, entries: patient.entries.map(e => (e.id === updated.id ? updated : e)) });
                setEntryForm({ mode: 'closed' });
            } else {
                const newEntry = await patientService.addEntry(patient.id, entry);
                setPatient({ ...patient, entries: patient.entries.concat(newEntry) });
            }
            setErrorMessage('');
            return true;
        } catch (error: unknown) {
            setErrorMessage(getErrorMessage(error));
            return false;
        }
    };

    const closeEntryForm = () => {
        setEntryForm({ mode: 'closed' });
        setErrorMessage('');
    };

    const submitPatientUpdate = async (values: PatientFormValues) => {
        if (!patient) {
            return;
        }
        try {
            const updated = await patientService.update(patient.id, values);
            setPatient(updated);
            onPatientUpdated(updated);
            setEditModalOpen(false);
            setEditError(undefined);
        } catch (error: unknown) {
            setEditError(getErrorMessage(error));
        }
    };

    const closeEditModal = () => {
        setEditModalOpen(false);
        setEditError(undefined);
    };

    const confirmDelete = async () => {
        if (!patient || !deleteTarget) {
            return;
        }
        const target = deleteTarget;
        setDeleteTarget(null);
        try {
            if (target.kind === 'patient') {
                await patientService.remove(patient.id);
                onPatientDeleted(patient.id);
                navigate('/');
            } else {
                await patientService.removeEntry(patient.id, target.entry.id);
                setPatient({ ...patient, entries: patient.entries.filter(e => e.id !== target.entry.id) });
                if (entryForm.mode === 'edit' && entryForm.entry.id === target.entry.id) {
                    setEntryForm({ mode: 'closed' });
                }
            }
            setErrorMessage('');
        } catch (error: unknown) {
            setErrorMessage(getErrorMessage(error));
        }
    };

    if (!patient) {
        return <Typography variant="body1">Loading...</Typography>;
    }

    return (
        <>
            <Typography variant="h4">{patient.name} <GenderIcon gender={patient.gender} /> </Typography>
            <Typography variant="body1">SSN: {patient.ssn}</Typography>
            <Typography variant="body1">Date of birth: {patient.dateOfBirth}</Typography>
            <Typography variant="body1">Occupation: {patient.occupation}</Typography>
            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                <Button variant="outlined" size="small" onClick={() => setEditModalOpen(true)}>
                    Edit patient
                </Button>
                {isAdmin && (
                    <Button variant="outlined" size="small" color="error" onClick={() => setDeleteTarget({ kind: 'patient' })}>
                        Delete patient
                    </Button>
                )}
            </Box>
            {errorMessage && <Alert severity="error" sx={{ mt: 2 }}>{errorMessage}</Alert>}
            {entryForm.mode === 'closed' ? (
                <Button type="button" variant="contained" sx={{ mt: 2 }} onClick={() =>
                    setEntryForm({ mode: 'add' })}>Add New Entry</Button>
            ) : (
                <AddEntryForm
                    // A new key remounts the form so it picks up the entry being edited.
                    key={entryForm.mode === 'edit' ? entryForm.entry.id : 'new'}
                    onSubmit={submitEntry}
                    diagnoses={diagnoses}
                    onCancel={closeEntryForm}
                    initialEntry={entryForm.mode === 'edit' ? entryForm.entry : undefined}
                />
            )}
            <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>Entries</Typography>
            {patient.entries.length === 0 ? (
                <Typography variant="body1">No entries</Typography>
            ) : (patient.entries.map(entry => (
                <EntryDetails
                    key={entry.id}
                    entry={entry}
                    diagnoses={diagnoses}
                    onEdit={() => {
                        setErrorMessage('');
                        setEntryForm({ mode: 'edit', entry });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onDelete={isAdmin ? () => setDeleteTarget({ kind: 'entry', entry }) : undefined}
                />
            )))}
            <AddPatientModal
                modalOpen={editModalOpen}
                onClose={closeEditModal}
                onSubmit={(values) => void submitPatientUpdate(values)}
                error={editError}
                title="Edit patient"
                submitLabel="Save"
                initialValues={toFormValues(patient)}
            />
            <ConfirmDialog
                open={deleteTarget !== null}
                title={deleteTarget?.kind === 'patient' ? 'Delete patient?' : 'Delete entry?'}
                message={deleteTarget?.kind === 'patient'
                    ? `${patient.name} and all of their entries will be permanently deleted.`
                    : 'This entry will be permanently deleted.'}
                onConfirm={() => void confirmDelete()}
                onCancel={() => setDeleteTarget(null)}
            />
        </>
    );
};

export default PatientPage;
