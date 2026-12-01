import { type Request, type Response, type NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { NewEntrySchema, NewPatientSchema, Role } from './types.ts';
import { HttpError } from './errors.ts';
import config from './config.ts';
import userService from './services/userService.ts';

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

// Replaces req.body with the parsed (trimmed, transformed) data; Zod errors become 400s.
export const bodyParser = (schema: z.ZodType) => (req: Request, _res: Response, next: NextFunction) => {
    try {
        req.body = schema.parse(req.body);
        next();
    } catch (error: unknown) {
        next(error);
    }
};

export const newPatientParser = bodyParser(NewPatientSchema);

export const newEntryParser = bodyParser(NewEntrySchema);

// ---------- Authentication (Full Stack Open part 4 pattern) ----------

export const tokenExtractor = (req: Request, _res: Response, next: NextFunction) => {
    const authorization = req.get('authorization');
    req.token = authorization?.startsWith('Bearer ') ? authorization.replace('Bearer ', '') : null;
    next();
};

const isTokenPayload = (value: unknown): value is { id: string } =>
    typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string';

// Verifies the token and loads the user from the database, so role changes and
// disabled accounts take effect immediately (not only when the token expires).
export const userExtractor = async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.token) {
        throw new HttpError(401, 'token missing');
    }

    const decoded = jwt.verify(req.token, config.SECRET);
    if (!isTokenPayload(decoded)) {
        throw new HttpError(401, 'token invalid');
    }

    const user = await userService.findById(decoded.id);
    if (!user) {
        throw new HttpError(401, 'user not found');
    }
    if (user.disabled) {
        throw new HttpError(401, 'account is disabled');
    }

    req.user = { id: user.id, username: user.username, role: user.role };
    next();
};

// Must run after userExtractor.
export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
    if (req.user?.role !== Role.Admin) {
        throw new HttpError(403, 'admin privileges required');
    }
    next();
};

// Returns the logged-in user set by userExtractor.
export const getAuthUser = (req: Request) => {
    if (!req.user) {
        throw new HttpError(401, 'authentication required');
    }
    return req.user;
};

// ---------- Errors ----------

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
    } else if (error instanceof jwt.TokenExpiredError) {
        res.status(401).send({ error: 'token expired' });
    } else if (error instanceof jwt.JsonWebTokenError) {
        res.status(401).send({ error: 'token invalid' });
    } else if (isMalformedJsonError(error)) {
        res.status(400).send({ error: 'malformed JSON in request body' });
    } else if (clientErrorStatus !== undefined && error instanceof Error) {
        res.status(clientErrorStatus).send({ error: error.message });
    } else {
        console.error(error);
        res.status(500).send({ error: 'internal server error' });
    }
};
