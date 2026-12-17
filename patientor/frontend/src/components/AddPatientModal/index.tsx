import { Dialog, DialogTitle, DialogContent, Divider, Alert } from '@mui/material';

import AddPatientForm from "./AddPatientForm";
import { PatientFormValues } from "../../types";

interface Props {
  modalOpen: boolean;
  onClose: () => void;
  onSubmit: (values: PatientFormValues) => void;
  error?: string;
  // Set these to reuse the modal for editing an existing patient.
  title?: string;
  submitLabel?: string;
  initialValues?: PatientFormValues;
}

const AddPatientModal = ({
  modalOpen, onClose, onSubmit, error, title = 'Add a new patient', submitLabel, initialValues
}: Props) => (
  <Dialog fullWidth={true} open={modalOpen} onClose={() => onClose()}>
    <DialogTitle>{title}</DialogTitle>
    <Divider />
    <DialogContent>
      {error && <Alert severity="error">{error}</Alert>}
      <AddPatientForm
        onSubmit={onSubmit}
        onCancel={onClose}
        initialValues={initialValues}
        submitLabel={submitLabel}
      />
    </DialogContent>
  </Dialog>
);

export default AddPatientModal;
