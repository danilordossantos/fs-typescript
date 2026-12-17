import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import diagnosesRouter from './routes/diagnoses.ts';
import patientsRouter from './routes/patients.ts';
import usersRouter from './routes/users.ts';
import loginRouter from './routes/login.ts';
import testingRouter from './routes/testing.ts';
import config from './config.ts';
import { errorMiddleware, tokenExtractor, unknownEndpoint, userExtractor } from './middleware.ts';

const app = express();
app.use(express.json());
app.use(cors());
app.use(tokenExtractor);

const PORT = Number(process.env.PORT) || 3001;

// Fly.io health check: answers without touching the database, so a slow or
// sleeping Neon compute never marks the machine as unhealthy.
app.get('/api/health', (_req, res) => {
    res.send({ status: 'ok' });
});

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

// Test-only routes (reset the database, promote a user to admin). Never
// registered outside NODE_ENV=test; the router also checks it on every request.
if (config.isTestEnvironment()) {
    console.warn([
        '',
        '*** WARNING: NODE_ENV=test. Testing routes are enabled at /api/testing. ***',
        '*** POST /api/testing/reset deletes ALL data, users included.           ***',
        '*** Never run this mode against the production database.                ***',
        '',
    ].join('\n'));
    app.use('/api/testing', testingRouter);
}

// Production (Dockerfile): Express also serves the built frontend from
// FRONTEND_DIST, so the app and the API share one origin and the frontend calls
// the relative /api. Any other GET that is not under /api gets index.html, so
// client-side routes such as /patients/:id and /admin/users work on reload.
// Unknown /api routes still fall through to the JSON 404 below.
if (config.FRONTEND_DIST) {
    const indexHtml = path.join(config.FRONTEND_DIST, 'index.html');
    if (!fs.existsSync(indexHtml)) {
        throw new Error(`FRONTEND_DIST is set, but ${indexHtml} does not exist`);
    }
    app.use(express.static(config.FRONTEND_DIST));
    app.get(/^(?!\/api(\/|$)).*/, (_req, res) => {
        res.sendFile(indexHtml);
    });
}

app.use(unknownEndpoint);
app.use(errorMiddleware);

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
