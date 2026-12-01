import express, { type Request, type Response } from 'express';
import patientService from '../services/patientService.ts';
import { type NewPatient, type NonSensitivePatient, type Patient } from '../types.ts';
import { newPatientParser, idParamValidator, requireAdmin } from '../middleware.ts';
import entriesRouter from './entries.ts';
import { HttpError } from '../errors.ts';

// All routes require a logged-in user (userExtractor is applied in index.ts).
const router = express.Router();

router.param('id', idParamValidator);

router.get('/', async (_req, res: Response<NonSensitivePatient[]>) => {
    const data = await patientService.getNonSensitivePatients();
    res.send(data);
});

router.get('/:id', async (req: Request<{ id: string }>, res: Response<Patient>) => {
    const patient = await patientService.getPatient(req.params.id);
    if (!patient) {
        throw new HttpError(404, 'patient not found');
    }
    res.send(patient);
});

router.post('/', newPatientParser, async (req: Request<unknown, unknown, NewPatient>, res: Response<Patient>) => {
    const addedPatient = await patientService.addPatient(req.body);
    res.status(201).json(addedPatient);
});

router.put('/:id', newPatientParser, async (req: Request<{ id: string }, unknown, NewPatient>, res: Response<Patient>) => {
    const updatedPatient = await patientService.updatePatient(req.params.id, req.body);
    if (!updatedPatient) {
        throw new HttpError(404, 'patient not found');
    }
    res.json(updatedPatient);
});

router.delete('/:id', requireAdmin, async (req: Request<{ id: string }>, res: Response) => {
    const deleted = await patientService.deletePatient(req.params.id);
    if (!deleted) {
        throw new HttpError(404, 'patient not found');
    }
    res.status(204).end();
});

router.use('/:id/entries', entriesRouter);

export default router;
