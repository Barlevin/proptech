import { Router } from 'express';
import { uuidParam } from '../../lib/http';
import { currentUser, requireAuth, requireRole } from '../../middleware/auth';
import { getMatch, listMatches, startCheckout } from './matches.service';

export const matchesRouter = Router();

matchesRouter.use(requireAuth, requireRole('buyer'));
matchesRouter.param('id', uuidParam);

matchesRouter.get('/', async (req, res) => {
  res.json(await listMatches(currentUser(req).id));
});

matchesRouter.get('/:id', async (req, res) => {
  res.json(await getMatch(currentUser(req).id, req.params.id));
});

matchesRouter.post('/:id/checkout', async (req, res) => {
  res.json(await startCheckout(currentUser(req).id, req.params.id));
});
