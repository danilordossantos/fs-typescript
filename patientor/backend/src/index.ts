import express from 'express';
import cors from 'cors';
import diagnosesRouter from './routes/diagnoses.ts';
import patientsRouter from './routes/patients.ts';
import usersRouter from './routes/users.ts';
import loginRouter from './routes/login.ts';
import { errorMiddleware, tokenExtractor, unknownEndpoint, userExtractor } from './middleware.ts';

const app = express();
app.use(express.json());
app.use(cors());
app.use(tokenExtractor);

const PORT = 3001;

app.get('/api/ping', (_req, res) => {
    console.log('someone pinged here');
    res.send('pong');
});

// Public: login, sign-up and username availability (admin-only user routes
// apply userExtractor themselves).
app.use('/api/login', loginRouter);
app.use('/api/users', usersRouter);

// Every patient, entry and diagnosis route requires a valid token.
app.use('/api/diagnoses', userExtractor, diagnosesRouter);
app.use('/api/patients', userExtractor, patientsRouter);

app.use(unknownEndpoint);
app.use(errorMiddleware);

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
