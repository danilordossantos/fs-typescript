import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import patientService from '../../services/patients';
import { Diagnosis, EntryWithAuthor, Gender, LoggedUser, Patient, PatientFormValues } from "../../types";
import { useEffect, useState } from "react";
import MaleIcon from '@mui/icons-material/Male';
import FemaleIcon from '@mui/icons-material/Female';
import TransgenderIcon from '@mui/icons-material/Transgender';
import { assertNever, getErrorMessage, getErrorStatus } from "../../utils";
import EntryDetails from "../EntryDetails";
import AddEntryForm from "../AddEntryForm";
import AddPatientModal from "../AddPatientModal";
import ConfirmDialog from "../ConfirmDialog";
import { Alert, AlertTitle, Box, Button, Typography } from "@mui/material";

interface Props {
    diagnoses: Diagnosis[];
    // Set when the diagnosis list failed to load.
    diagnosesError?: string;
    onRetryDiagnoses: () => void;
    user: LoggedUser;
    onPatientUpdated: (patient: Patient) => void;
    onPatientDeleted: (id: string) => void;
}

// The entry form is either closed, adding a new entry or editing an existing one.
type EntryFormState =
    | { mode: 'closed' }
    | { mode: 'add' }
    | { mode: 'edit', entry: EntryWithAuthor };

// Result of loading the patient for a given URL id. Keeping the id makes
// "loading" derivable: a result for another id means the new one is still loading.
type LoadResult =
    | { status: 'found' }
    | { status: 'notFound' }
    | { status: 'error', message: string };

// What the confirmation dialog is about to delete.
type DeleteTarget =
    | { kind: 'patient' }
    | { kind: 'entry', entry: EntryWithAuthor };

const GenderIcon = ({ gender }: { gender: Gender }) => {
    switch (gender) {
        case Gender.Male:
            return <MaleIcon titleAccess="Male" />;
        case Gender.Female:
            return <FemaleIcon titleAccess="Female" />;
        case Gender.Other:
            return <TransgenderIcon titleAccess="Other" />;
        default:
            return assertNever(gender);
    }
};

const toFormValues = ({ name, occupation, gender, ssn, dateOfBirth }: Patient): PatientFormValues =>
    ({ name, occupation, gender, ssn, dateOfBirth });

const PatientPage = ({ diagnoses, diagnosesError, onRetryDiagnoses, user, onPatientUpdated, onPatientDeleted }: Props) => {
    const [patient, setPatient] = useState<Patient>();
    const [loaded, setLoaded] = useState<{ id: string, result: LoadResult }>();
    const [errorMessage, setErrorMessage] = useState('');
    const [entryForm, setEntryForm] = useState<EntryFormState>({ mode: 'closed' });
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editError, setEditError] = useState<string>();
    // Kept after the dialog closes so its text does not change during the closing animation.
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const params = useParams();
    const navigate = useNavigate();
    const isAdmin = user.role === 'admin';

    useEffect(() => {
        const id = params.id;
        if (!id) {
            return;
        }
        // Ignores a response that arrives after the user moved to another patient.
        let ignore = false;
        const fetchPatientPage = async () => {
            try {
                const patient = await patientService.getPatient(id);
                if (!ignore) {
                    setPatient(patient);
                    setLoaded({ id, result: { status: 'found' } });
                }
            } catch (error: unknown) {
                const status = getErrorStatus(error);
                // 401 is handled globally (logout and redirect to login).
                if (ignore || status === 401) {
                    return;
                }
                // 400 means a malformed id, which cannot belong to any patient either.
                setLoaded({
                    id,
                    result: status === 404 || status === 400
                        ? { status: 'notFound' }
                        : { status: 'error', message: getErrorMessage(error) },
                });
            }
        };
        void fetchPatientPage();
        return () => {
            ignore = true;
        };
    }, [params.id]);

    // Entries feed the health rating shown in the patient list, so the list is updated too.
    const updatePatientEntries = (entries: EntryWithAuthor[]) => {
        if (!patient) {
            return;
        }
        const updated = { ...patient, entries };
        setPatient(updated);
        onPatientUpdated(updated);
    };

    const handleEntrySaved = (saved: EntryWithAuthor) => {
        if (!patient) {
            return;
        }
        const exists = patient.entries.some(e => e.id === saved.id);
        updatePatientEntries(exists
            ? patient.entries.map(e => (e.id === saved.id ? saved : e))
            : patient.entries.concat(saved));
        // A new entry keeps the form open (it resets itself); an edit closes it.
        if (exists) {
            setEntryForm({ mode: 'closed' });
        }
    };

    const closeEntryForm = () => {
        setEntryForm({ mode: 'closed' });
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
        setConfirmOpen(false);
        try {
            if (target.kind === 'patient') {
                await patientService.remove(patient.id);
                onPatientDeleted(patient.id);
                navigate('/');
            } else {
                await patientService.removeEntry(patient.id, target.entry.id);
                updatePatientEntries(patient.entries.filter(e => e.id !== target.entry.id));
                if (entryForm.mode === 'edit' && entryForm.entry.id === target.entry.id) {
                    setEntryForm({ mode: 'closed' });
                }
            }
            setErrorMessage('');
        } catch (error: unknown) {
            setErrorMessage(getErrorMessage(error));
        }
    };

    const askDelete = (target: DeleteTarget) => {
        setDeleteTarget(target);
        setConfirmOpen(true);
    };

    const backToList = (
        <Button component={RouterLink} to="/" variant="outlined" sx={{ mt: 2 }}>
            Back to patient list
        </Button>
    );

    if (!loaded || loaded.id !== params.id) {
        return <Typography variant="body1">Loading...</Typography>;
    }

    if (loaded.result.status === 'notFound') {
        return (
            <>
                <Alert severity="warning">
                    <AlertTitle>Patient not found</AlertTitle>
                    There is no patient with this id. It may have been deleted, or the link is wrong.
                </Alert>
                {backToList}
            </>
        );
    }

    if (loaded.result.status === 'error' || !patient) {
        return (
            <>
                <Alert severity="error">
                    <AlertTitle>Could not load the patient</AlertTitle>
                    {loaded.result.status === 'error' ? loaded.result.message : 'Unknown error'}
                </Alert>
                {backToList}
            </>
        );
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
                    <Button variant="outlined" size="small" color="error" onClick={() => askDelete({ kind: 'patient' })}>
                        Delete patient
                    </Button>
                )}
            </Box>
            {diagnosesError && (
                <Alert
                    severity="warning"
                    sx={{ mt: 2 }}
                    action={<Button color="inherit" size="small" onClick={onRetryDiagnoses}>Try again</Button>}
                >
                    Diagnoses could not be loaded ({diagnosesError}), so diagnosis names are missing
                    and cannot be selected in the entry form.
                </Alert>
            )}
            {errorMessage && <Alert severity="error" sx={{ mt: 2 }}>{errorMessage}</Alert>}
            {entryForm.mode === 'closed' ? (
                <Button type="button" variant="contained" sx={{ mt: 2 }} onClick={() =>
                    setEntryForm({ mode: 'add' })}>Add New Entry</Button>
            ) : (
                <AddEntryForm
                    // A new key remounts the form so it picks up the entry being edited.
                    key={entryForm.mode === 'edit' ? entryForm.entry.id : 'new'}
                    patientId={patient.id}
                    diagnoses={diagnoses}
                    onSuccess={handleEntrySaved}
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
                    onDelete={isAdmin ? () => askDelete({ kind: 'entry', entry }) : undefined}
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
                open={confirmOpen}
                title={deleteTarget?.kind === 'patient' ? 'Delete patient?' : 'Delete entry?'}
                message={deleteTarget?.kind === 'patient'
                    ? `${patient.name} and all of their entries will be permanently deleted.`
                    : 'This entry will be permanently deleted.'}
                onConfirm={() => void confirmDelete()}
                onCancel={() => setConfirmOpen(false)}
            />
        </>
    );
};

export default PatientPage;
