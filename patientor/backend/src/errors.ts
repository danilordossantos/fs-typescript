// Error with an HTTP status, thrown by services and turned into a response
// by errorMiddleware.
export class HttpError extends Error {
    status: number;

    constructor(status: number, message: string) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
    }
}
