import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { STUDIO_VOICES, type StudioVoiceName } from './studio-script.service';

export const studioTtsRequestSchema = z.object({
  transcript: z.string().min(1, 'O texto para narração é obrigatório.').max(6000, 'Texto excede o limite de 6000 caracteres.'),
  voice: z.enum(STUDIO_VOICES),
  style: z.string().max(300, 'Instrução de estilo excede 300 caracteres.').optional(),
  modelTier: z.enum(['flash', 'flash-lite']).optional().default('flash'),
});

export type StudioTtsRequest = {
  transcript: string;
  voice: StudioVoiceName;
  style?: string;
  modelTier?: 'flash' | 'flash-lite';
};

interface IStepContentLike {
  type?: string;
  data?: string;
}

interface IStepLike {
  type?: string;
  content?: IStepContentLike[];
}

function extractAudioBase64(interaction: {
  output_audio?: { data?: string | undefined } | undefined;
  steps?: unknown[];
}): string | null {
  if (interaction.output_audio?.data) {
    return interaction.output_audio.data;
  }

  let fallbackAudio: string | null = null;
  if (Array.isArray(interaction.steps)) {
    for (const rawStep of interaction.steps) {
      const step = rawStep as IStepLike;
      if (step?.type !== 'model_output' || !Array.isArray(step.content)) {
        continue;
      }
      for (const item of step.content) {
        if (item?.type === 'audio' && typeof item.data === 'string' && item.data.length > 0) {
          fallbackAudio = item.data;
        }
      }
    }
  }

  return fallbackAudio;
}

export class StudioTtsService {
  private client: GoogleGenAI;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('Chave de API do Gemini não configurada.');
    }
    this.client = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1beta' },
    });
  }

  async execute({ transcript, voice, style, modelTier = 'flash' }: StudioTtsRequest): Promise<Buffer> {
    const model = modelTier === 'flash-lite' ? 'gemini-3.8-flash-lite-tts' : 'gemini-3.8-flash-tts';
    const cleanStyle = style?.trim();

    const interaction = await this.client.interactions.create({
      model,
      input: [
        {
          type: 'user_input',
          content: [
            {
              type: 'text',
              text: transcript,
              ...(cleanStyle
                ? {
                    annotations: [
                      {
                        type: 'speech_metadata',
                        style: cleanStyle,
                      },
                    ],
                  }
                : {}),
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ voice }],
      },
    });

    const base64Audio = extractAudioBase64(interaction);
    if (!base64Audio) {
      throw new Error('O Gemini TTS não retornou dados de áudio.');
    }

    return Buffer.from(base64Audio, 'base64');
  }
}
