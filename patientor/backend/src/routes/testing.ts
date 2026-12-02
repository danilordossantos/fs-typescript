// Test-only routes (Full Stack Open part 5 pattern). index.ts only registers
// this router when NODE_ENV is "test", and every request checks it again here,
// so the routes cannot be reached in any other environment.
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import config from '../config.ts';
import testingService from '../services/testingService.ts';
import userService from '../services/userService.ts';
import { bodyParser } from '../middleware.ts';
import { UsernameSchema } from '../types.ts';

const router = express.Router();

// Answers like any unknown endpoint, so the routes stay invisible outside tests.
router.use((_req: Request, res: Response, next: NextFunction) => {
    if (!config.isTestEnvironment()) {
        res.status(404).send({ error: 'unknown endpoint' });
        return;
    }
    next();
});

// Empties the database and reseeds the sample patients and diagnoses.
router.post('/reset', async (_req, res: Response) => {
    await testingService.resetDatabase();
    res.status(204).end();
});

const MakeAdminSchema = z.object({
    email: z.string().trim().pipe(z.email()),
    username: UsernameSchema.optional(),
});

type MakeAdminRequest = z.infer<typeof MakeAdminSchema>;

// Same logic as `npm run make-admin`, so tests can create an admin through the API.
router.post('/make-admin', bodyParser(MakeAdminSchema), async (req: Request<unknown, unknown, MakeAdminRequest>, res: Response) => {
    const updated = await userService.promoteToAdmin(req.body.email, req.body.username);
    res.json(updated);
});

export default router;
