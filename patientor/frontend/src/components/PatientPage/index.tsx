import { useParams } from "react-router-dom";
import patientService from '../../services/patients';
import { Diagnosis, EntryWithoutId, Gender, Patient } from "../../types";
import { useEffect, useState } from "react";
import MaleIcon from '@mui/icons-material/Male';
import FemaleIcon from '@mui/icons-material/Female';
import TransgenderIcon from '@mui/icons-material/Transgender';
import { assertNever, getErrorMessage } from "../../utils";
import EntryDetails from "../EntryDetails";
import AddEntryForm from "../AddEntryForm";
import { Alert, Button, Typography } from "@mui/material";

interface Props {
    diagnoses: Diagnosis[]
}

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

const PatientPage = ({ diagnoses }: Props) => {
    const [patient, setPatient] = useState<Patient>();
    const [errorMessage, setErrorMessage] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const params = useParams();

    useEffect(() => {
        const fetchPatientPage = async () => {
            if (params.id) {
                const patient = await patientService.getPatient(params.id);
                setPatient(patient);
            }
        };
        void fetchPatientPage();
    }, [params.id]);

    const submitNewEntry = async (entry: EntryWithoutId): Promise<boolean> => {
        if (!patient) {
            return false;
        }

        try {
            const newEntry = await patientService.addEntry(patient.id, entry);
            setPatient({ ...patient, entries: patient.entries.concat(newEntry) });
            setErrorMessage('');
            return true;
        } catch (error: unknown) {
            setErrorMessage(getErrorMessage(error));
            return false;
        }
    };
    
    const handleCancel = () => {
        setIsFormOpen(false);
        setErrorMessage('');
    };

    if (!patient) {
        return <Typography variant="body1">Loading...</Typography>;
    }

    return (
        <>
            <Typography variant="h4">{patient.name} <GenderIcon gender={patient.gender} /> </Typography>
            <Typography variant="body1">SSN: {patient.ssn}</Typography>
            <Typography variant="body1">Occupation: {patient.occupation}</Typography>
            {errorMessage && <Alert severity="error">{errorMessage}</Alert>}
            {isFormOpen ? (
                <AddEntryForm onSubmit={submitNewEntry} diagnoses={diagnoses} onCancel={handleCancel} />) : (
                <Button type="button" variant="contained" sx={{ mt: 2 }} onClick={() =>
                    setIsFormOpen(true)}>Add New Entry</Button>)}
            <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>Entries</Typography>
            {patient.entries.length === 0 ? (
                <Typography variant="body1">No entries</Typography>
            ) : (patient.entries.map(entry => (
                <EntryDetails key={entry.id} entry={entry} diagnoses={diagnoses} />
            )))}
        </>
    );
};

export default PatientPage;
