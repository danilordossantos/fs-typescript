import { type Request, type Response, type NextFunction } from 'express';
import { NewEntrySchema, NewPatientSchema } from './types.ts';
import { HttpError } from './errors.ts';
import { z } from 'zod';

// Accepts any 8-4-4-4-12 hex id (what PostgreSQL's uuid type accepts),
// so malformed ids get a 400 instead of a database error.
const IdSchema = z.guid();

export const idParamValidator = (_req: Request, res: Response, next: NextFunction, value: unknown) => {
    if (IdSchema.safeParse(value).success) {
        next();
    } else {
        res.status(400).send({ error: 'malformatted id' });
    }
};

export const newPatientParser = (req: Request, _res: Response, next: NextFunction) => {
    try {
        req.body = NewPatientSchema.parse(req.body);
        next();
    } catch (error: unknown) {
        next(error);
    }
};

export const newEntryParser = (req: Request, _res: Response, next: NextFunction) => {
    try {
        req.body = NewEntrySchema.parse(req.body);
        next();
    } catch (error: unknown) {
        next(error);
    }
};

export const unknownEndpoint = (_req: Request, res: Response) => {
    res.status(404).send({ error: 'unknown endpoint' });
};

const isMalformedJsonError = (error: unknown): boolean =>
    error instanceof SyntaxError && 'type' in error && error.type === 'entity.parse.failed';

// Client errors raised by Express itself (e.g. body-parser's 413 "request entity too large").
const getClientErrorStatus = (error: unknown): number | undefined => {
    if (error instanceof Error && 'status' in error && typeof error.status === 'number'
        && error.status >= 400 && error.status < 500) {
        return error.status;
    }
    return undefined;
};

// Joins Zod issues into one readable message, e.g. "name: Too small: ...; ssn: Invalid input: ...".
const formatZodError = (error: z.ZodError): string =>
    error.issues
        .map(issue => (issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
        .join('; ');

// Every error response has the same shape: { error: string }.
export const errorMiddleware = (error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
        next(error);
        return;
    }

    const clientErrorStatus = getClientErrorStatus(error);

    if (error instanceof z.ZodError) {
        res.status(400).send({ error: formatZodError(error) });
    } else if (error instanceof HttpError) {
        res.status(error.status).send({ error: error.message });
    } else if (isMalformedJsonError(error)) {
        res.status(400).send({ error: 'malformed JSON in request body' });
    } else if (clientErrorStatus !== undefined && error instanceof Error) {
        res.status(clientErrorStatus).send({ error: error.message });
    } else {
        console.error(error);
        res.status(500).send({ error: 'internal server error' });
    }
};
