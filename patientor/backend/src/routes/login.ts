import express, { type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import config from '../config.ts';
import userService from '../services/userService.ts';
import { bodyParser } from '../middleware.ts';
import { HttpError } from '../errors.ts';
import { LoginSchema, type LoginCredentials, type LoginResponse, type TokenPayload } from '../types.ts';

const router = express.Router();

router.post('/', bodyParser(LoginSchema), async (req: Request<unknown, unknown, LoginCredentials>, res: Response<LoginResponse>) => {
    const { email, password } = req.body;

    const user = await userService.findByEmail(email);
    const passwordCorrect = user === undefined
        ? false
        : await bcrypt.compare(password, user.passwordHash);

    if (!user || !passwordCorrect) {
        throw new HttpError(401, 'invalid email or password');
    }
    // Only revealed after the password is verified.
    if (user.disabled) {
        throw new HttpError(401, 'account is disabled');
    }

    const payload: TokenPayload = { id: user.id, username: user.username, role: user.role };
    const token = jwt.sign(payload, config.SECRET, { expiresIn: config.TOKEN_EXPIRES_IN_SECONDS });

    res.status(200).send({ token, ...payload });
});

export default router;
