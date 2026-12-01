import express, { type Response } from 'express';
import diagnosisService from '../services/diagnosisService.ts';
import type { Diagnosis } from '../types.ts';

const router = express.Router();

router.get('/', async (_req, res: Response<Diagnosis[]>) => {
    const data = await diagnosisService.getDiagnoses();
    res.send(data);
});

export default router;
