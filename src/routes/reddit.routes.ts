import { Router } from 'express';
import { RedditController } from '../controllers/reddit.controller';
import { ensureAuthenticated } from '../middlewares/ensure-authenticated';

const redditRoutes = Router();
const redditController = new RedditController();

redditRoutes.post('/reddit/fetch', ensureAuthenticated, redditController.handle);

export { redditRoutes };