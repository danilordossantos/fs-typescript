import express, { type Request, type Response } from 'express';
import { z } from 'zod';
import userService from '../services/userService.ts';
import {
    bodyParser,
    getAuthUser,
    idParamValidator,
    requireAdmin,
    userExtractor,
} from '../middleware.ts';
import {
    NewUserSchema,
    UsernameSchema,
    UserStatusSchema,
    type CreatedUser,
    type NewUser,
    type UserListItem,
    type UsernameAvailability,
    type UserStatus,
} from '../types.ts';

const router = express.Router();

router.param('id', idParamValidator);

// Public: live username check for the sign-up form.
router.get('/availability', async (req, res: Response<UsernameAvailability>) => {
    const { username } = z.object({ username: UsernameSchema }).parse(req.query);
    res.send(await userService.checkUsernameAvailability(username));
});

// Public sign-up; admins use the same endpoint from the admin area.
// Always creates role 'user'.
router.post('/', bodyParser(NewUserSchema), async (req: Request<unknown, unknown, NewUser>, res: Response<CreatedUser>) => {
    const user = await userService.createUser(req.body);
    res.status(201).json(user);
});

// ---------- Admin only ----------

router.get('/', userExtractor, requireAdmin, async (_req, res: Response<UserListItem[]>) => {
    res.send(await userService.listUsers());
});

router.patch(
    '/:id',
    userExtractor,
    requireAdmin,
    bodyParser(UserStatusSchema),
    async (req: Request<{ id: string }, unknown, UserStatus>, res: Response<UserListItem>) => {
        const admin = getAuthUser(req);
        res.json(await userService.setDisabled(admin.id, req.params.id, req.body.disabled));
    },
);

router.delete('/:id', userExtractor, requireAdmin, async (req: Request<{ id: string }>, res: Response) => {
    const admin = getAuthUser(req);
    await userService.deleteUser(admin.id, req.params.id);
    res.status(204).end();
});

export default router;
