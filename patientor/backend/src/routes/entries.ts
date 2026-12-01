import express, { type Request, type Response } from 'express';
import entryService from '../services/entryService.ts';
import type { EntryWithAuthor, EntryWithoutId } from '../types.ts';
import { newEntryParser, idParamValidator } from '../middleware.ts';
import { HttpError } from '../errors.ts';

// Mounted at /api/patients/:id/entries; mergeParams exposes the patient :id.
// The patient id is validated by router.param in the patients router.
const router = express.Router({ mergeParams: true });

type PatientParams = { id: string };
type EntryParams = { id: string, entryId: string };

router.param('entryId', idParamValidator);

router.get('/', async (req: Request<PatientParams>, res: Response<EntryWithAuthor[]>) => {
    const entries = await entryService.getEntries(req.params.id);
    if (!entries) {
        throw new HttpError(404, 'patient not found');
    }
    res.send(entries);
});

router.post('/', newEntryParser, async (req: Request<PatientParams, unknown, EntryWithoutId>, res: Response<EntryWithAuthor>) => {
    // The author is filled in from the logged-in user once authentication is added.
    const addedEntry = await entryService.addEntry(req.params.id, req.body, null);
    if (!addedEntry) {
        throw new HttpError(404, 'patient not found');
    }
    res.status(201).json(addedEntry);
});

router.put('/:entryId', newEntryParser, async (req: Request<EntryParams, unknown, EntryWithoutId>, res: Response<EntryWithAuthor>) => {
    const updatedEntry = await entryService.updateEntry(req.params.id, req.params.entryId, req.body);
    if (!updatedEntry) {
        throw new HttpError(404, 'entry not found');
    }
    res.json(updatedEntry);
});

router.delete('/:entryId', async (req: Request<EntryParams>, res: Response) => {
    const deleted = await entryService.deleteEntry(req.params.id, req.params.entryId);
    if (!deleted) {
        throw new HttpError(404, 'entry not found');
    }
    res.status(204).end();
});

export default router;
