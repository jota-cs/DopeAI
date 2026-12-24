import { Request, Response } from 'express';
import { z } from 'zod';
import { RedditService } from '../services/reddit.service';

const redditBodySchema = z.object({
  url: z.string().url('Insira uma URL válida do Reddit (Post ou Subreddit).'),
});

export class RedditController {
  async handle(req: Request, res: Response): Promise<Response> {
    try {
      const { url } = redditBodySchema.parse(req.body);

      const redditService = new RedditService();
      const content = await redditService.execute(url);

      return res.status(200).json(content);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Erro de validação', errors: error.errors });
      }
      return res.status(500).json({ message: error.message });
    }
  }
}