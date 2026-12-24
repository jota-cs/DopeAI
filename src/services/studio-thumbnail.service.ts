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
  headline: z.string().min(1).max(160),
  highlightWord: z.string().max(40),
  badgeText: z.string().max(36),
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
      description:
        'Exactly 3 distinct minimalist Reddit-video thumbnail concept variants (shock, tension, mystery) with clear full-sentence story titles, explicit video-part badges, and softly blurred contextual backgrounds.',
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
            description:
              'Narrative framing angle for the Reddit story title: shock (direct post title), tension (conflict/dilemma focus), or mystery (twist/discovery focus).',
          },
          angleLabel: {
            type: 'string',
            description:
              'Short label in the target language describing the title framing (e.g. "Título Direto do Post", "Foco no Conflito", "Foco na Virada", max 45 chars).',
          },
          headline: {
            type: 'string',
            description:
              'Natural sentence-case Reddit video title (NOT ALL CAPS) in the target language, 7 to 16 words (max 145 chars), clearly stating the story premise like a real captivating Reddit post without vague 3-word clickbait.',
          },
          highlightWord: {
            type: 'string',
            description:
              '1 to 3 consecutive words copied verbatim from headline for subtle accent coloring (max 40 chars).',
          },
          badgeText: {
            type: 'string',
            description:
              'Explicit video part indicator in the target language (uppercase, max 28 chars), such as "PARTE 1", "PARTE 2", "HISTÓRIA COMPLETA", or "PARTE ÚNICA" (EN: "PART 1", "PART 2", "FULL STORY").',
          },
          subtext: {
            type: 'string',
            description:
              'Concise minimalist supporting context line in the target language (max 100 chars).',
          },
          layoutPreset: {
            type: 'string',
            enum: [...THUMBNAIL_LAYOUT_PRESETS],
            description:
              'Minimalist Reddit composition preset ("reddit_spotlight" preferred, or "split_drama" / "viral_shock").',
          },
          recommendedAccentHex: {
            type: 'string',
            description:
              'Clean 6-digit hex accent color fitting a minimalist Reddit card aesthetic such as #FF4500, #FACC15, #EF4444, or #22D3EE.',
          },
          imagePrompt: {
            type: 'string',
            description:
              'Minimalist English backdrop prompt describing a softly blurred contextual photographic environment (shallow depth of field, soft bokeh, calm moody setting subtly representing the story). MUST exclude exaggerated faces, clutter, text, letters, words, logos, UI, or watermarks.',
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
const VIDEO_PART_BADGE_REGEX =
  /(\bparte?\b|\bpart\b|hist[oó]ria|relato|complet|full|\b[uú]nica\b|final|atualiza|update|\bato\b|\bact\b|\bep\.?\b|epis[oó]dio|cap[ií]tulo|chapter|\bpt\.?\s*\d|\b\d+\s*\/\s*\d+\b|one[\s-]?shot)/i;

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
    layoutPreset: 'reddit_spotlight',
    accentHex: '#FF4500',
    labelPt: 'Título Direto do Post',
    labelEn: 'Direct Story Title',
    badgePt: 'HISTÓRIA COMPLETA',
    badgeEn: 'FULL STORY',
  },
  tension: {
    layoutPreset: 'split_drama',
    accentHex: '#FACC15',
    labelPt: 'Foco no Conflito',
    labelEn: 'Conflict Focus',
    badgePt: 'PARTE 1',
    badgeEn: 'PART 1',
  },
  mystery: {
    layoutPreset: 'viral_shock',
    accentHex: '#22D3EE',
    labelPt: 'Foco na Virada',
    labelEn: 'Twist Focus',
    badgePt: 'HISTÓRIA COMPLETA',
    badgeEn: 'FULL STORY',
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
  const source = normalized || fallback.replace(/\s+/g, ' ').trim();
  if (source.length <= maxLen) {
    return source;
  }
  const sliced = source.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  if (lastSpace >= Math.floor(maxLen * 0.7)) {
    return sliced.slice(0, lastSpace).trim();
  }
  return sliced.trim();
}

function normalizeHeadlineCase(text: string): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  const lettersOnly = trimmed.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '');
  if (
    lettersOnly.length >= 10 &&
    lettersOnly === lettersOnly.toUpperCase() &&
    lettersOnly !== lettersOnly.toLowerCase()
  ) {
    const lower = trimmed.toLowerCase();
    return lower.replace(/[a-zà-öø-ÿ]/i, (firstChar) => firstChar.toUpperCase());
  }
  return trimmed;
}

function resolveDefaultPartBadge(
  context: GenerateThumbnailConceptsRequest['context'],
  defaults: (typeof ANGLE_DEFAULTS)[ThumbnailAngle],
  isPt: boolean
): string {
  const probe = `${context.title} ${context.hookTitle}`;
  if (/\b(?:parte?|update|atualiza[çc][aã]o)\s*2\b/i.test(probe)) {
    return isPt ? 'PARTE 2' : 'PART 2';
  }
  if (/\b(?:parte?|update|atualiza[çc][aã]o)\s*3\b/i.test(probe)) {
    return isPt ? 'PARTE 3' : 'PART 3';
  }
  if (
    context.archetype === 'boru' ||
    /\b(?:parte?\s*1|part\s*1|update|atualiza[çc][aã]o|continua)\b/i.test(probe)
  ) {
    return isPt ? 'PARTE 1' : 'PART 1';
  }
  return isPt ? defaults.badgePt : defaults.badgeEn;
}

function normalizePartBadge(candidate: string | undefined, fallbackBadge: string): string {
  const cleaned = (candidate || '').replace(/\s+/g, ' ').trim();
  if (!cleaned || !VIDEO_PART_BADGE_REGEX.test(cleaned)) {
    return clampText(fallbackBadge, 36, fallbackBadge).toUpperCase();
  }
  return clampText(cleaned, 36, fallbackBadge).toUpperCase();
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
    const lowerHeadline = headline.toLowerCase();
    const matchIndex = lowerHeadline.indexOf(cleanSuggested.toLowerCase());
    if (matchIndex !== -1) {
      return headline.slice(matchIndex, matchIndex + cleanSuggested.length).trim();
    }
    if (cleanSuggested.split(/\s+/).length <= 3) {
      return cleanSuggested;
    }
  }
  const words = headline.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const trailingPair = words.slice(-2).join(' ');
    if (trailingPair.length <= 40) {
      return trailingPair;
    }
  }
  const fallback = words[words.length - 1] || words[0] || headline;
  return fallback.slice(0, 40).trim();
}

function buildConceptsPrompt(context: GenerateThumbnailConceptsRequest['context']): string {
  const languageLabel =
    context.language === 'pt-BR' ? 'Brazilian Portuguese (pt-BR)' : 'US English (en-US)';
  const isPt = context.language === 'pt-BR';
  const orientationGuidance =
    context.aspectRatio === '9:16'
      ? 'vertical 9:16 minimalist framing with a softly blurred, out-of-focus contextual environment and calm uncluttered space behind a clean Reddit story title card and video-part badge'
      : 'horizontal 16:9 widescreen minimalist framing with a softly blurred, out-of-focus contextual environment, gentle bokeh depth, and calm uncluttered space behind a clean Reddit story title card and video-part badge';

  const variant1Label = isPt ? 'Título Direto do Post' : 'Direct Story Title';
  const variant2Label = isPt ? 'Foco no Conflito' : 'Conflict Focus';
  const variant3Label = isPt ? 'Foco na Virada' : 'Twist Focus';

  return [
    'You are a minimalist editorial creative director specializing in authentic Reddit storytelling video thumbnails (YouTube, Shorts, Reels, TikTok).',
    'Generate EXACTLY 3 minimalist Reddit-specific thumbnail concept variants following the JSON schema strictly.',
    '',
    '## Creative Philosophy (Minimalist Reddit Video Standard)',
    '- Viewers of Reddit storytelling videos reject loud, vague 3-word clickbait slogans ("ELE FEZ ISSO!", "HE DID THIS!").',
    '- Instead, prioritize: (1) a crystal-clear, natural Reddit post title that states what the video story is about, (2) a clear badge indicating WHICH PART of the video it is, and (3) a calm, minimalist softly blurred contextual background.',
    '',
    '## Required Variants (MUST return one of each in order)',
    `1. id: "thumb-1", angle: "shock", angleLabel: "${variant1Label}" — Clear, faithful title summarizing the main event/premise of the Reddit post.`,
    `2. id: "thumb-2", angle: "tension", angleLabel: "${variant2Label}" — Clear title highlighting the absurd rule, moral dilemma, or central confrontation of the story.`,
    `3. id: "thumb-3", angle: "mystery", angleLabel: "${variant3Label}" — Clear title highlighting the unexpected detail, clue, or discovery that changes everything in the story.`,
    '',
    '## Strict Language & Copy Rules',
    `- Write angleLabel, headline, highlightWord, badgeText, and subtext in: ${languageLabel}.`,
    '- headline: Natural sentence case (like a real Reddit post title — NEVER write the full headline in ALL CAPS). Must be 7 to 16 words (max 145 chars), leaving the video plot/title completely clear. Zero vague clickbait.',
    '- badgeText (VIDEO PART INDICATOR): MUST clearly state which part of the video this is! Use "PARTE 1" (EN: "PART 1") if the context is a long saga (`boru`), multi-update story, or open cliffhanger; use "PARTE 2" (EN: "PART 2") if the source explicitly says Part 2; use "HISTÓRIA COMPLETA" or "PARTE ÚNICA" (EN: "FULL STORY") if it is a complete self-contained story. Never use generic hype words like "REVELADO" or "EXPOSED".',
    '- highlightWord: 1 to 3 consecutive words copied EXACTLY (same spelling and casing) from headline for a subtle accent highlight without shouting.',
    '- subtext: One calm, concise supporting context line complementing the title without repeating it (max 100 chars).',
    '- layoutPreset: Choose from "reddit_spotlight", "split_drama", or "viral_shock" (preferring "reddit_spotlight" for the classic clean Reddit card look while varying cleanly across variants).',
    '- recommendedAccentHex: Valid 6-digit hex color matching a clean Reddit aesthetic (e.g. #FF4500, #FACC15, #22D3EE, #EF4444).',
    '',
    '## Strict Minimalist Blurred Backdrop Rules (`imagePrompt`)',
    '- Write imagePrompt EXCLUSIVELY in English.',
    `- Frame for ${orientationGuidance}.`,
    '- Describe a minimalist, softly blurred photographic background (shallow depth of field, soft bokeh, calm atmospheric blur) that subtly represents the real-world environment/context of the story (e.g. "softly blurred modern office desk at night, warm bokeh lights, minimalist moody atmosphere, shallow depth of field").',
    '- NEVER ask for exaggerated close-up faces, screaming people, busy collages, Reddit logos, phone screenshots, subtitles, text overlays, typography, or watermarks.',
    `- End every imagePrompt with: "${NO_TEXT_DIRECTIVE}"`,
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
      ? 'Vertical 9:16 minimalist composition with smooth out-of-focus depth, balanced subtle ambient lighting, and calm uncluttered space suitable behind a minimalist Reddit story title card.'
      : 'Horizontal 16:9 widescreen minimalist composition with smooth out-of-focus depth, gentle atmospheric lighting, and calm uncluttered space across the frame suitable behind a minimalist Reddit story title card.';

  return [
    'Minimalist photographic softly blurred contextual background, soft bokeh, shallow depth of field, subtle defocused real-world environment evoking a blurred video frame, natural moody color grading, calm clean composition suitable behind a minimalist Reddit title card.',
    composition,
    `Contextual scene direction: ${prompt.trim()}`,
    'STRICTLY NO text, NO letters, NO words, NO numbers, NO typography, NO captions, NO logos, NO UI elements, NO icons, NO watermarks, NO speech bubbles, NO exaggerated facial close-ups.',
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

      const fallbackHeadline = normalizeHeadlineCase(context.title);
      const headline = clampText(
        raw?.headline ? normalizeHeadlineCase(raw.headline) : undefined,
        160,
        fallbackHeadline
      );
      const highlightWord = pickHighlightWord(headline, raw?.highlightWord);
      const angleLabel = clampText(
        raw?.angleLabel,
        60,
        isPt ? defaults.labelPt : defaults.labelEn
      );
      const fallbackBadge = resolveDefaultPartBadge(context, defaults, isPt);
      const badgeText = normalizePartBadge(raw?.badgeText, fallbackBadge);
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
          : `Minimalist softly blurred contextual environment inspired by "${context.title}", subtle ${context.tensionLevel.replace(/_/g, ' ')} mood, shallow depth of field, gentle bokeh lighting, calm uncluttered composition behind a clean Reddit story card.`;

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
