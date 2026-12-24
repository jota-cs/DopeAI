import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

export const THUMBNAIL_LAYOUT_PRESETS = ['reddit_spotlight', 'split_drama', 'viral_shock'] as const;
export const THUMBNAIL_ANGLES = ['shock', 'tension', 'mystery'] as const;
export const THUMBNAIL_MODEL_TIERS = ['balanced', 'fast'] as const;
export const THUMBNAIL_ARCHETYPES = [
  'revenge',
  'ulpt',
  'confession',
  'boru',
  'mystery',
  'general',
] as const;
export const THUMBNAIL_TENSION_LEVELS = [
  'high_suspense',
  'explosive_drama',
  'cold_revenge',
  'mystery_creep',
] as const;

export type ThumbnailLayoutPreset = (typeof THUMBNAIL_LAYOUT_PRESETS)[number];
export type ThumbnailAngle = (typeof THUMBNAIL_ANGLES)[number];
export type ThumbnailModelTier = (typeof THUMBNAIL_MODEL_TIERS)[number];

export interface ThumbnailConceptVariant {
  id: string;
  angle: ThumbnailAngle;
  angleLabel: string;
  headline: string;
  highlightWord: string;
  badgeText: string;
  subtext: string;
  layoutPreset: ThumbnailLayoutPreset;
  recommendedAccentHex: string;
  imagePrompt: string;
}

export const thumbnailConceptVariantSchema = z.object({
  id: z.string().min(1).max(40),
  angle: z.enum(THUMBNAIL_ANGLES),
  angleLabel: z.string().min(1).max(60),
  headline: z.string().min(1).max(80),
  highlightWord: z.string().min(1).max(40),
  badgeText: z.string().min(1).max(36),
  subtext: z.string().min(1).max(120),
  layoutPreset: z.enum(THUMBNAIL_LAYOUT_PRESETS),
  recommendedAccentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  imagePrompt: z.string().min(10).max(1200),
});

export const generateThumbnailConceptsSchema = z.object({
  context: z.object({
    title: z.string().min(1).max(200),
    subreddit: z.string().min(1).max(100),
    author: z.string().min(1).max(120),
    upsLabel: z.string().max(40).optional(),
    commentsLabel: z.string().max(40).optional(),
    hookTitle: z.string().min(1).max(400),
    archetype: z.enum(THUMBNAIL_ARCHETYPES),
    tensionLevel: z.enum(THUMBNAIL_TENSION_LEVELS),
    aspectRatio: z.enum(['9:16', '16:9']),
    language: z.enum(['pt-BR', 'en-US']),
    accentColor: z.string().max(20).optional(),
    cardTheme: z.enum(['dark', 'light']).optional(),
    segmentsSummary: z.string().min(1).max(3000),
  }),
});

export const generateThumbnailImageSchema = z.object({
  prompt: z.string().min(10).max(1200),
  aspectRatio: z.enum(['9:16', '16:9']),
  modelTier: z.enum(THUMBNAIL_MODEL_TIERS).optional().default('balanced'),
});

export type GenerateThumbnailConceptsRequest = z.infer<typeof generateThumbnailConceptsSchema>;
export type GenerateThumbnailImageRequest = z.infer<typeof generateThumbnailImageSchema>;

export interface GeneratedThumbnailConceptsResponse {
  variants: ThumbnailConceptVariant[];
}

export interface GeneratedThumbnailImageResult {
  buffer: Buffer;
  mimeType: string;
}

const rawVariantSchema = z.object({
  id: z.string().optional(),
  angle: z.enum(THUMBNAIL_ANGLES).optional(),
  angleLabel: z.string().optional(),
  headline: z.string().optional(),
  highlightWord: z.string().optional(),
  badgeText: z.string().optional(),
  subtext: z.string().optional(),
  layoutPreset: z.enum(THUMBNAIL_LAYOUT_PRESETS).optional(),
  recommendedAccentHex: z.string().optional(),
  imagePrompt: z.string().optional(),
});

const rawConceptsResponseSchema = z.object({
  variants: z.array(rawVariantSchema).min(1).max(6),
});

const THUMBNAIL_CONCEPTS_JSON_SCHEMA = {
  type: 'object',
  required: ['variants'],
  properties: {
    variants: {
      type: 'array',
      minItems: 3,
      maxItems: 3,
      description: 'Exactly 3 distinct high-CTR thumbnail concept variants: shock, tension, mystery.',
      items: {
        type: 'object',
        required: [
          'id',
          'angle',
          'angleLabel',
          'headline',
          'highlightWord',
          'badgeText',
          'subtext',
          'layoutPreset',
          'recommendedAccentHex',
          'imagePrompt',
        ],
        properties: {
          id: {
            type: 'string',
            description: 'Identifier: thumb-1, thumb-2, or thumb-3.',
          },
          angle: {
            type: 'string',
            enum: [...THUMBNAIL_ANGLES],
            description: 'Distinct CTR angle for this variant.',
          },
          angleLabel: {
            type: 'string',
            description: 'Short label in the target language describing the angle (max 40 chars).',
          },
          headline: {
            type: 'string',
            description: 'Punchy 3 to 6 word high-CTR headline in the target language (max 65 chars).',
          },
          highlightWord: {
            type: 'string',
            description: '1 to 2 words copied exactly from headline to highlight visually (max 30 chars).',
          },
          badgeText: {
            type: 'string',
            description: 'Short urgency badge in the target language (max 24 chars, uppercase style).',
          },
          subtext: {
            type: 'string',
            description: 'One-line curiosity hook in the target language (max 100 chars).',
          },
          layoutPreset: {
            type: 'string',
            enum: [...THUMBNAIL_LAYOUT_PRESETS],
            description: 'Best matching composition preset for this angle.',
          },
          recommendedAccentHex: {
            type: 'string',
            description: 'Vibrant 6-digit hex color such as #FF4500, #FACC15, #EF4444, or #22D3EE.',
          },
          imagePrompt: {
            type: 'string',
            description:
              'Cinematic English backdrop generation prompt tailored to the story. MUST explicitly exclude any text, letters, words, logos, UI, or watermarks.',
          },
        },
      },
    },
  },
};

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const NO_TEXT_DIRECTIVE =
  'STRICTLY NO text, NO letters, NO words, NO logos, NO UI elements, NO watermarks.';

const ANGLE_DEFAULTS: Record<
  ThumbnailAngle,
  {
    layoutPreset: ThumbnailLayoutPreset;
    accentHex: string;
    labelPt: string;
    labelEn: string;
    badgePt: string;
    badgeEn: string;
  }
> = {
  shock: {
    layoutPreset: 'viral_shock',
    accentHex: '#EF4444',
    labelPt: 'Choque / Revelação',
    labelEn: 'Shock / Reveal',
    badgePt: 'REVELADO',
    badgeEn: 'EXPOSED',
  },
  tension: {
    layoutPreset: 'split_drama',
    accentHex: '#FACC15',
    labelPt: 'Tensão Máxima',
    labelEn: 'Peak Tension',
    badgePt: 'SEM VOLTA',
    badgeEn: 'NO WAY BACK',
  },
  mystery: {
    layoutPreset: 'reddit_spotlight',
    accentHex: '#22D3EE',
    labelPt: 'Mistério',
    labelEn: 'Mystery',
    badgePt: 'ALGO ERRADO',
    badgeEn: 'SOMETHING OFF',
  },
};

interface IImageStepContentLike {
  type?: string;
  data?: string;
  mime_type?: string;
}

interface IImageStepLike {
  type?: string;
  content?: IImageStepContentLike[];
}

function parseJsonResponse(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(cleaned);
}

function sanitizeHexColor(candidate: string | undefined, fallback: string): string {
  const trimmed = (candidate || '').trim();
  if (HEX_COLOR_REGEX.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback;
}

function clampText(value: string | undefined, maxLen: number, fallback: string): string {
  const normalized = (value || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return fallback.slice(0, maxLen).trim();
  return normalized.slice(0, maxLen).trim();
}

function ensureNoTextClause(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  const hasGuard = /no text|no letters|no words|without text/i.test(cleaned);
  const suffix = hasGuard ? '' : ` ${NO_TEXT_DIRECTIVE}`;
  const maxBaseLen = 1000 - suffix.length;
  return `${cleaned.slice(0, maxBaseLen).trim()}${suffix}`.slice(0, 1000).trim();
}

function pickHighlightWord(headline: string, suggested: string | undefined): string {
  const cleanSuggested = (suggested || '').replace(/\s+/g, ' ').trim();
  if (cleanSuggested && cleanSuggested.length <= 40) {
    return cleanSuggested;
  }
  const words = headline.split(/\s+/).filter(Boolean);
  const fallback = words[words.length - 1] || words[0] || headline;
  return fallback.slice(0, 40).trim();
}

function buildConceptsPrompt(context: GenerateThumbnailConceptsRequest['context']): string {
  const languageLabel =
    context.language === 'pt-BR' ? 'Brazilian Portuguese (pt-BR)' : 'US English (en-US)';
  const orientationGuidance =
    context.aspectRatio === '9:16'
      ? 'vertical 9:16 framing with clean upper/lower negative space for bold stacked headline and Reddit card overlay'
      : 'horizontal 16:9 widescreen framing with dramatic rule-of-thirds subject placed on one side and clean dark negative space on the opposite side for headline overlay';

  return [
    'You are an elite viral YouTube/TikTok thumbnail creative director specializing in Reddit storytelling channels.',
    'Generate EXACTLY 3 distinct, high-CTR thumbnail concept variants following the JSON schema strictly.',
    '',
    '## Required Angles (MUST return one of each in order)',
    '1. id: "thumb-1", angle: "shock" — Immediate disbelief, twist, or explosive reveal.',
    '2. id: "thumb-2", angle: "tension" — Escalating confrontation, high stakes, or moral breaking point.',
    '3. id: "thumb-3", angle: "mystery" — Uncanny clue, hidden secret, or unanswered dread.',
    '',
    '## Strict Language & Copy Rules',
    `- Write angleLabel, headline, highlightWord, badgeText, and subtext in: ${languageLabel}.`,
    '- headline: 3 to 6 punchy words engineered for instant mobile readability (max 65 chars). No clickbait fluff, stick faithfully to the story.',
    '- highlightWord: 1 to 2 words that appear EXACTLY inside headline for contrast coloring.',
    '- badgeText: Short uppercase urgency badge (max 24 chars).',
    '- subtext: One concise curiosity line complementing the headline (max 100 chars).',
    '- layoutPreset: Choose from "viral_shock", "split_drama", or "reddit_spotlight". Aim to diversify presets across the 3 variants.',
    '- recommendedAccentHex: Valid 6-digit hex color matching the emotional tone (e.g. #FF4500, #FACC15, #EF4444, #22D3EE).',
    '',
    '## Strict Backdrop Image Prompt Rules',
    '- Write imagePrompt EXCLUSIVELY in English.',
    `- Frame for ${orientationGuidance}.`,
    '- Describe a cinematic, hyper-detailed, high-contrast photorealistic scene inspired directly by the story setting, lighting, mood, and central conflict (no generic abstract swirls).',
    `- End every imagePrompt with: "${NO_TEXT_DIRECTIVE}"`,
    '- Never request Reddit logos, phone screenshots, subtitles, text overlays, typography, or watermarks.',
    '',
    '## Story & Production Context',
    `- Title: ${context.title}`,
    `- Subreddit: ${context.subreddit}`,
    `- Author: u/${context.author.replace(/^u\//i, '')}`,
    `- Metrics: ${context.upsLabel || 'N/A'} upvotes | ${context.commentsLabel || 'N/A'} comments`,
    `- Hook Title: ${context.hookTitle}`,
    `- Archetype: ${context.archetype}`,
    `- Tension Level: ${context.tensionLevel}`,
    `- Aspect Ratio: ${context.aspectRatio}`,
    `- Preferred Theme: ${context.cardTheme || 'dark'} | User Accent: ${context.accentColor || '#FF4500'}`,
    '- Narrative Summary:',
    context.segmentsSummary,
  ].join('\n');
}

function buildBackdropPrompt(prompt: string, aspectRatio: '9:16' | '16:9'): string {
  const composition =
    aspectRatio === '9:16'
      ? 'Vertical 9:16 cinematic composition with strong foreground-to-background depth and clean darkened negative space in the upper and lower thirds for overlay framing.'
      : 'Horizontal 16:9 widescreen cinematic composition following rule of thirds, keeping the focal subject sharply lit on one side and clean dark atmospheric negative space on the opposite side for overlay framing.';

  return [
    'Photorealistic cinematic video thumbnail backdrop, dramatic high-contrast studio lighting, volumetric atmosphere, rich color grading, crisp depth of field, sharp focal point.',
    composition,
    `Scene direction: ${prompt.trim()}`,
    'STRICTLY NO text, NO letters, NO words, NO numbers, NO typography, NO captions, NO logos, NO UI elements, NO icons, NO watermarks, NO speech bubbles.',
  ].join(' ');
}

function extractImageOutput(interaction: {
  output_image?: { data?: string | undefined; mime_type?: string | undefined } | undefined;
  steps?: unknown[];
}): { data: string; mimeType: string } | null {
  if (interaction.output_image?.data) {
    return {
      data: interaction.output_image.data,
      mimeType: interaction.output_image.mime_type || 'image/png',
    };
  }

  let fallback: { data: string; mimeType: string } | null = null;
  if (Array.isArray(interaction.steps)) {
    for (const rawStep of interaction.steps) {
      const step = rawStep as IImageStepLike;
      if (step?.type !== 'model_output' || !Array.isArray(step.content)) {
        continue;
      }
      for (const item of step.content) {
        if (item?.type === 'image' && typeof item.data === 'string' && item.data.length > 0) {
          fallback = {
            data: item.data,
            mimeType: item.mime_type || 'image/png',
          };
        }
      }
    }
  }

  return fallback;
}

export class StudioThumbnailService {
  private apiKey: string;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('Chave de API do Gemini não configurada.');
    }
    this.apiKey = apiKey;
  }

  async generateConcepts(
    payload: GenerateThumbnailConceptsRequest
  ): Promise<GeneratedThumbnailConceptsResponse> {
    const { context } = payload;
    const ai = new GoogleGenAI({ apiKey: this.apiKey });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: buildConceptsPrompt(context),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: THUMBNAIL_CONCEPTS_JSON_SCHEMA,
      },
    });

    const rawOutput = interaction.output_text;
    if (!rawOutput) {
      throw new Error('O Gemini não retornou conceitos de thumbnail.');
    }

    let parsedJson: unknown;
    try {
      parsedJson = parseJsonResponse(rawOutput);
    } catch {
      throw new Error('O Gemini retornou um JSON inválido para os conceitos de thumbnail.');
    }

    const parsed = rawConceptsResponseSchema.parse(parsedJson);
    const remaining = [...parsed.variants];
    const isPt = context.language === 'pt-BR';
    const userAccentHex = HEX_COLOR_REGEX.test((context.accentColor || '').trim())
      ? (context.accentColor as string).trim().toUpperCase()
      : null;

    const normalizedVariants: ThumbnailConceptVariant[] = THUMBNAIL_ANGLES.map((angle, index) => {
      const defaults = ANGLE_DEFAULTS[angle];
      let matchedIndex = remaining.findIndex((item) => item.angle === angle);
      if (matchedIndex === -1 && remaining.length > 0) {
        matchedIndex = 0;
      }
      const raw = matchedIndex >= 0 ? remaining.splice(matchedIndex, 1)[0] : undefined;

      const fallbackHeadline = context.title.slice(0, 65).trim();
      const headline = clampText(raw?.headline, 80, fallbackHeadline);
      const highlightWord = pickHighlightWord(headline, raw?.highlightWord);
      const angleLabel = clampText(
        raw?.angleLabel,
        60,
        isPt ? defaults.labelPt : defaults.labelEn
      );
      const badgeText = clampText(
        raw?.badgeText,
        36,
        isPt ? defaults.badgePt : defaults.badgeEn
      );
      const subtext = clampText(raw?.subtext, 120, context.hookTitle);
      const layoutPreset: ThumbnailLayoutPreset =
        raw?.layoutPreset && THUMBNAIL_LAYOUT_PRESETS.includes(raw.layoutPreset)
          ? raw.layoutPreset
          : defaults.layoutPreset;
      const fallbackAccent = index === 0 && userAccentHex ? userAccentHex : defaults.accentHex;
      const recommendedAccentHex = sanitizeHexColor(raw?.recommendedAccentHex, fallbackAccent);
      const rawImagePrompt =
        raw?.imagePrompt && raw.imagePrompt.trim().length >= 10
          ? raw.imagePrompt
          : `Dramatic cinematic ${context.archetype} scene inspired by "${context.title}", ${context.tensionLevel.replace(/_/g, ' ')} mood, moody high-contrast rim lighting, shallow depth of field, clean negative space for overlay.`;

      return thumbnailConceptVariantSchema.parse({
        id: `thumb-${index + 1}`,
        angle,
        angleLabel,
        headline,
        highlightWord,
        badgeText,
        subtext,
        layoutPreset,
        recommendedAccentHex,
        imagePrompt: ensureNoTextClause(rawImagePrompt),
      });
    });

    return { variants: normalizedVariants };
  }

  async generateBackdropImage(
    payload: GenerateThumbnailImageRequest
  ): Promise<GeneratedThumbnailImageResult> {
    const ai = new GoogleGenAI({
      apiKey: this.apiKey,
      httpOptions: { timeout: 120_000 },
    });

    const model =
      payload.modelTier === 'fast' ? 'gemini-3.1-flash-lite-image' : 'gemini-nano-banana-2.1';

    const interaction = await ai.interactions.create({
      model,
      input: buildBackdropPrompt(payload.prompt, payload.aspectRatio),
      response_format: {
        type: 'image',
        aspect_ratio: payload.aspectRatio,
        image_size: '1K',
      },
    });

    const imageOutput = extractImageOutput(interaction);
    if (!imageOutput) {
      throw new Error('O Gemini não retornou dados de imagem para a thumbnail.');
    }

    const normalizedMime = imageOutput.mimeType.toLowerCase();
    const mimeType = ALLOWED_IMAGE_MIMES.has(normalizedMime)
      ? normalizedMime
      : 'image/png';

    return {
      buffer: Buffer.from(imageOutput.data, 'base64'),
      mimeType,
    };
  }
}
