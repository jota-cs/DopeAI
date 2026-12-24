import { Router } from 'express';
import { StudioController } from '../controllers/studio.controller';
import { ensureAuthenticated } from '../middlewares/ensure-authenticated';

const studioRoutes = Router();
const studioController = new StudioController();

studioRoutes.post('/studio/generate-script', ensureAuthenticated, studioController.generateScript);
studioRoutes.post('/studio/tts', ensureAuthenticated, studioController.generateTts);
studioRoutes.post(
  '/studio/generate-thumbnail-concepts',
  ensureAuthenticated,
  studioController.generateThumbnailConcepts
);
studioRoutes.post(
  '/studio/generate-thumbnail-image',
  ensureAuthenticated,
  studioController.generateThumbnailImage
);
studioRoutes.get('/studio/projects', ensureAuthenticated, studioController.listProjects);
studioRoutes.post('/studio/projects', ensureAuthenticated, studioController.saveProject);
studioRoutes.delete('/studio/projects/:id', ensureAuthenticated, studioController.deleteProject);

export { studioRoutes };
