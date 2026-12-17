import type { AuthUser } from './types.ts';

// Properties added to the request by tokenExtractor and userExtractor.
declare global {
    namespace Express {
        interface Request {
            token?: string | null;
            user?: AuthUser;
        }
    }
}

export {};
