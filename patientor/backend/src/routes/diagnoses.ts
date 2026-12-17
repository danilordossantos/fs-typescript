import express, { type Request, type Response } from 'express';
import diagnosisService from '../services/diagnosisService.ts';
import { bodyParser, requireAdmin } from '../middleware.ts';
import {
    DiagnosisUpdateSchema,
    NewDiagnosisSchema,
    type Diagnosis,
    type DiagnosisUpdate,
    type NewDiagnosis,
} from '../types.ts';

// All routes require a logged-in user (userExtractor is applied in index.ts).
const router = express.Router();

router.get('/', async (_req, res: Response<Diagnosis[]>) => {
    const data = await diagnosisService.getDiagnoses();
    res.send(data);
});

router.post('/', requireAdmin, bodyParser(NewDiagnosisSchema), async (req: Request<unknown, unknown, NewDiagnosis>, res: Response<Diagnosis>) => {
    const added = await diagnosisService.addDiagnosis(req.body);
    res.status(201).json(added);
});

router.put('/:code', requireAdmin, bodyParser(DiagnosisUpdateSchema), async (req: Request<{ code: string }, unknown, DiagnosisUpdate>, res: Response<Diagnosis>) => {
    const updated = await diagnosisService.updateDiagnosis(req.params.code, req.body);
    res.json(updated);
});

export default router;
