import axios from 'axios';
import { Entry, ErrorResponse, HealthCheckRating } from './types';

export const SERVER_UNAVAILABLE_MESSAGE = 'The server is unavailable. Try again in a moment.';

// Extracts the backend's { error: string } message from a failed request.
export const getErrorMessage = (error: unknown): string => {
    if (axios.isAxiosError<ErrorResponse>(error)) {
        // No response at all: the backend is down or unreachable (axios "Network Error").
        if (!error.response) {
            return SERVER_UNAVAILABLE_MESSAGE;
        }
        const message = error.response?.data?.error;
        if (typeof message === 'string' && message.length > 0) {
            return message;
        }
        return error.message;
    }
    console.error('Unknown error', error);
    return 'Unknown error';
};

export const assertNever = (value: never): never => {
    throw new Error(`Unhandled discriminated union member: ${JSON.stringify(value)}`);
};

// HTTP status of a failed axios request, or undefined for other errors.
export const getErrorStatus = (error: unknown): number | undefined =>
    axios.isAxiosError(error) ? error.response?.status : undefined;

// Same rule as the backend's patient list: the most recent HealthCheck entry by
// date; on a tie the worst (highest) rating wins. Null when there is none.
export const latestHealthCheckRating = (entries: Entry[]): HealthCheckRating | null => {
    let latest: { date: string, rating: HealthCheckRating } | null = null;
    for (const entry of entries) {
        if (entry.type !== 'HealthCheck') {
            continue;
        }
        // ISO dates (YYYY-MM-DD) sort correctly as strings.
        if (latest === null
            || entry.date > latest.date
            || (entry.date === latest.date && entry.healthCheckRating > latest.rating)) {
            latest = { date: entry.date, rating: entry.healthCheckRating };
        }
    }
    return latest?.rating ?? null;
};
