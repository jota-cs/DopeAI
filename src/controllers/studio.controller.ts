import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { z } from 'zod';
import { VideoProjectRepository } from '../repositories/video-project.repository';
import {
  StudioScriptService,
  STUDIO_VOICES,
  generateScriptRequestSchema,
  generatedStudioScriptSchema,
} from '../services/studio-script.service';
import { StudioTtsService, studioTtsRequestSchema } from '../services/studio-tts.service';
import {
  StudioThumbnailService,
  generateThumbnailConceptsSchema,
  generateThumbnailImageSchema,
} from '../services/studio-thumbnail.service';

type AuthenticatedRequest = Request & { userId?: string };

const saveProjectSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  title: z.string().min(1, 'O título é obrigatório.').max(200),
  subreddit: z.string().min(1, 'O subreddit é obrigatório.').max(100),
  aspectRatio: z.enum(['9:16', '16:9']),
  visualMode: z.enum(['hook_card_captions', 'reading_in_card']),
  voiceName: z.enum(STUDIO_VOICES),
  scriptData: generatedStudioScriptSchema,
});

const projectIdParamsSchema = z.object({
  id: z.string().min(1, 'ID do projeto inválido.').max(120),
});

function getAuthenticatedUserId(req: Request): string | null {
  const userId = (req as AuthenticatedRequest).userId || req.body?.userId;
  return typeof userId === 'string' && userId.trim().length > 0 ? userId : null;
}

export class StudioController {
  async generateScript(req: Request, res: Response): Promise<Response> {
    try {
      const payload = generateScriptRequestSchema.parse(req.body);
      const service = new StudioScriptService();
      const script = await service.execute(payload);
      return res.status(200).json(script);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Erro de validação', errors: error.errors });
      }
      const message = error instanceof Error ? error.message : 'Erro interno ao gerar roteiro.';
      return res.status(500).json({ message });
    }
  }

  async generateTts(req: Request, res: Response): Promise<Response> {
    try {
      const payload = studioTtsRequestSchema.parse(req.body);
      const service = new StudioTtsService();
      const wavBuffer = await service.execute(payload);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuffer.length));
      return res.status(200).send(wavBuffer);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Erro de validação', errors: error.errors });
      }
      const message = error instanceof Error ? error.message : 'Erro interno ao gerar áudio TTS.';
      return res.status(500).json({ message });
    }
  }

  async generateThumbnailConcepts(req: Request, res: Response): Promise<Response> {
    try {
      const payload = generateThumbnailConceptsSchema.parse(req.body);
      const service = new StudioThumbnailService();
      const result = await service.generateConcepts(payload);
      return res.status(200).json(result);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Erro de validação', errors: error.errors });
      }
      const message =
        error instanceof Error ? error.message : 'Erro interno ao gerar conceitos de thumbnail.';
      return res.status(500).json({ message });
    }
  }

  async generateThumbnailImage(req: Request, res: Response): Promise<Response> {
    try {
      const payload = generateThumbnailImageSchema.parse(req.body);
      const service = new StudioThumbnailService();
      const { buffer, mimeType } = await service.generateBackdropImage(payload);

      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Length', String(buffer.length));
      return res.status(200).send(buffer);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Erro de validação', errors: error.errors });
      }
      const message =
        error instanceof Error ? error.message : 'Erro interno ao gerar imagem de thumbnail.';
      return res.status(500).json({ message });
    }
  }

  async listProjects(req: Request, res: Response): Promise<Response> {
    try {
      const userId = getAuthenticatedUserId(req);
      if (!userId) {
        return res.status(401).json({ message: 'Usuário não autenticado.' });
      }

      const repository = new VideoProjectRepository();
      const projects = await repository.findByUserId(userId);
      return res.status(200).json(projects);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Erro ao listar projetos.';
      return res.status(500).json({ message });
    }
  }

  async saveProject(req: Request, res: Response): Promise<Response> {
    try {
      const userId = getAuthenticatedUserId(req);
      if (!userId) {
        return res.status(401).json({ message: 'Usuário não autenticado.' });
      }

      const payload = saveProjectSchema.parse(req.body);
      const repository = new VideoProjectRepository();
      const { project, updated } = await repository.upsertByUser(userId, {
        id: payload.id,
        title: payload.title,
        subreddit: payload.subreddit,
        aspectRatio: payload.aspectRatio,
        visualMode: payload.visualMode,
        voiceName: payload.voiceName,
        scriptData: payload.scriptData as unknown as Prisma.InputJsonValue,
      });

      return res.status(updated ? 200 : 201).json(project);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Erro de validação', errors: error.errors });
      }
      const message = error instanceof Error ? error.message : 'Erro ao salvar projeto.';
      return res.status(500).json({ message });
    }
  }

  async deleteProject(req: Request, res: Response): Promise<Response> {
    try {
      const userId = getAuthenticatedUserId(req);
      if (!userId) {
        return res.status(401).json({ message: 'Usuário não autenticado.' });
      }

      const { id } = projectIdParamsSchema.parse(req.params);
      const repository = new VideoProjectRepository();
      const deleted = await repository.deleteByIdAndUser(id, userId);

      if (!deleted) {
        return res.status(404).json({ message: 'Projeto não encontrado.' });
      }

      return res.status(200).json({ deleted: true });
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Erro de validação', errors: error.errors });
      }
      const message = error instanceof Error ? error.message : 'Erro ao excluir projeto.';
      return res.status(500).json({ message });
    }
  }
}
