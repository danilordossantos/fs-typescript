import { useState } from "react";
import { Alert, AlertTitle, Box, Table, Button, TableHead, Typography, TableCell, TableRow, TableBody } from '@mui/material';

import { PatientFormValues, PatientListItem, LoadStatus } from "../../types";
import AddPatientModal from "../AddPatientModal";

import HealthRatingBar from "../HealthRatingBar";

import patientService from "../../services/patients";
import { Link } from "react-router-dom";
import { getErrorMessage } from "../../utils";

interface Props {
  patients: PatientListItem[]
  setPatients: React.Dispatch<React.SetStateAction<PatientListItem[]>>
  status: LoadStatus;
  onRetry: () => void;
}

const PatientListPage = ({ patients, setPatients, status, onRetry }: Props) => {

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [error, setError] = useState<string>();

  const openModal = (): void => setModalOpen(true);

  const closeModal = (): void => {
    setModalOpen(false);
    setError(undefined);
  };

  const submitNewPatient = async (values: PatientFormValues) => {
    try {
      const patient = await patientService.create(values);
      // A new patient has no entries, so no health rating yet.
      const { id, name, dateOfBirth, gender, occupation } = patient;
      setPatients(patients.concat({ id, name, dateOfBirth, gender, occupation, latestHealthCheckRating: null }));
      setModalOpen(false);
    } catch (e: unknown) {
      setError(getErrorMessage(e));
    }
  };

  return (
    <div className="App">
      <Box>
        <Typography align="center" variant="h6">
          Patient list
        </Typography>
      </Box>
      {status.state === 'loading' && (
        <Typography variant="body1" sx={{ my: 2 }}>Loading patients...</Typography>
      )}
      {/* Never show an empty table when the request failed: that would look like "no patients". */}
      {status.state === 'error' && (
        <Alert
          severity="error"
          sx={{ my: 2 }}
          action={<Button color="inherit" size="small" onClick={onRetry}>Try again</Button>}
        >
          <AlertTitle>Could not load the patient list</AlertTitle>
          {status.message}
        </Alert>
      )}
      {status.state === 'loaded' && (
        <>
          <Table sx={{ marginBottom: "1em" }}>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Gender</TableCell>
                <TableCell>Occupation</TableCell>
                <TableCell>Health Rating</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {patients.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4}>No patients yet</TableCell>
                </TableRow>
              )}
              {patients.map((patient: PatientListItem) => (
                <TableRow key={patient.id}>
                  <TableCell><Link to={`/patients/${patient.id}`}>{patient.name}</Link></TableCell>
                  <TableCell>{patient.gender}</TableCell>
                  <TableCell>{patient.occupation}</TableCell>
                  <TableCell>
                    {patient.latestHealthCheckRating !== null && (
                      <HealthRatingBar showText={false} rating={patient.latestHealthCheckRating} />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button variant="contained" onClick={() => openModal()}>
            Add New Patient
          </Button>
        </>
      )}
      <AddPatientModal
        modalOpen={modalOpen}
        onSubmit={submitNewPatient}
        error={error}
        onClose={closeModal}
      />
    </div>
  );
};

export default PatientListPage;
