import axios from 'axios';
import { ErrorResponse } from './types';

// Extracts the backend's { error: string } message from a failed request.
export const getErrorMessage = (error: unknown): string => {
    if (axios.isAxiosError<ErrorResponse>(error)) {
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
