import { Prisma, PrismaClient, type VideoProject } from '@prisma/client';

const prisma = new PrismaClient();

export interface IUpsertVideoProjectDTO {
  id?: string;
  title: string;
  subreddit: string;
  aspectRatio: '9:16' | '16:9';
  visualMode: 'hook_card_captions' | 'reading_in_card';
  voiceName: string;
  scriptData: Prisma.InputJsonValue;
}

export interface IUpsertVideoProjectResult {
  project: VideoProject;
  updated: boolean;
}

const DEFAULT_PROJECTS_LIMIT = 20;

export class VideoProjectRepository {
  async findByUserId(userId: string): Promise<VideoProject[]> {
    return prisma.videoProject.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: DEFAULT_PROJECTS_LIMIT,
    });
  }

  async upsertByUser(
    userId: string,
    data: IUpsertVideoProjectDTO
  ): Promise<IUpsertVideoProjectResult> {
    if (data.id) {
      const existing = await prisma.videoProject.findFirst({
        where: { id: data.id, userId },
        select: { id: true },
      });

      if (existing) {
        const updatedProject = await prisma.videoProject.update({
          where: { id: existing.id },
          data: {
            title: data.title,
            subreddit: data.subreddit,
            aspectRatio: data.aspectRatio,
            visualMode: data.visualMode,
            voiceName: data.voiceName,
            scriptData: data.scriptData,
          },
        });
        return { project: updatedProject, updated: true };
      }
    }

    const createdProject = await prisma.videoProject.create({
      data: {
        title: data.title,
        subreddit: data.subreddit,
        aspectRatio: data.aspectRatio,
        visualMode: data.visualMode,
        voiceName: data.voiceName,
        scriptData: data.scriptData,
        userId,
      },
    });
    return { project: createdProject, updated: false };
  }

  async deleteByIdAndUser(id: string, userId: string): Promise<boolean> {
    const result = await prisma.videoProject.deleteMany({
      where: { id, userId },
    });
    return result.count > 0;
  }
}
