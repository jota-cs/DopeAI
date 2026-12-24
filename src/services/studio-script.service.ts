import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  thumbnailConceptVariantSchema,
  type ThumbnailConceptVariant,
} from './studio-thumbnail.service';

export const SCRIPT_PHASES = ['hook', 'setup', 'tension', 'climax', 'cta'] as const;
export const STUDIO_VOICES = [
  'Algenib',
  'Enceladus',
  'Fenrir',
  'Kore',
  'Charon',
  'Sulafat',
  'Zephyr',
  'Puck',
] as const;
export const STORY_ARCHETYPES = [
  'revenge',
  'ulpt',
  'confession',
  'boru',
  'mystery',
  'general',
] as const;

export type ScriptPhase = (typeof SCRIPT_PHASES)[number];
export type StudioVoiceName = (typeof STUDIO_VOICES)[number];
export type StoryArchetype = (typeof STORY_ARCHETYPES)[number];

export interface StudioScriptSegment {
  id: string;
  phase: ScriptPhase;
  displayText: string;
  ttsTranscript: string;
  estimatedDurationSec: number;
}

export interface GeneratedStudioScript {
  title: string;
  archetype: StoryArchetype;
  suggestedVoice: StudioVoiceName;
  ttsStyleInstruction: string;
  redditCard: {
    subreddit: string;
    author: string;
    upsLabel: string;
    commentsLabel: string;
    hookTitle: string;
  };
  segments: StudioScriptSegment[];
  thumbnailConcepts?: ThumbnailConceptVariant[];
}

export const redditTopCommentSchema = z.object({
  author: z.string().min(1).max(120),
  body: z.string().min(1).max(1200),
  ups: z.number().finite().optional().default(0),
});

export const generateScriptRequestSchema = z.object({
  post: z.object({
    subreddit: z.string().min(1).max(100),
    title: z.string().min(1).max(400),
    author: z.string().min(1).max(120),
    ups: z.number().finite().nonnegative().optional(),
    num_comments: z.number().finite().nonnegative().optional(),
    selftext: z.string().max(12000).optional(),
    top_comments: z.array(redditTopCommentSchema).max(5).optional(),
  }),
  options: z.object({
    aspectRatio: z.enum(['9:16', '16:9']),
    targetDuration: z.enum(['short_60', 'medium_120', 'long_180']),
    tensionLevel: z.enum(['high_suspense', 'explosive_drama', 'cold_revenge', 'mystery_creep']),
    language: z.enum(['pt-BR', 'en-US']),
  }),
});

export type GenerateScriptRequest = z.infer<typeof generateScriptRequestSchema>;

const rawScriptResponseSchema = z.object({
  title: z.string().min(1),
  archetype: z.enum(STORY_ARCHETYPES).catch('general'),
  suggestedVoice: z.enum(STUDIO_VOICES).catch('Algenib'),
  ttsStyleInstruction: z.string().min(1),
  redditCard: z.object({
    subreddit: z.string().optional(),
    author: z.string().optional(),
    upsLabel: z.string().optional(),
    commentsLabel: z.string().optional(),
    hookTitle: z.string().min(1),
  }),
  segments: z
    .array(
      z.object({
        id: z.string().optional(),
        phase: z.enum(SCRIPT_PHASES).catch('tension'),
        displayText: z.string().min(1),
        ttsTranscript: z.string().min(1),
        estimatedDurationSec: z.number().finite().positive().catch(12),
      })
    )
    .min(1)
    .max(12),
  thumbnailConcepts: z.array(thumbnailConceptVariantSchema).max(6).optional(),
});

export const generatedStudioScriptSchema = z.object({
  title: z.string().min(1).max(200),
  archetype: z.enum(STORY_ARCHETYPES),
  suggestedVoice: z.enum(STUDIO_VOICES),
  ttsStyleInstruction: z.string().min(1).max(300),
  redditCard: z.object({
    subreddit: z.string().min(1).max(100),
    author: z.string().min(1).max(120),
    upsLabel: z.string().min(1).max(30),
    commentsLabel: z.string().min(1).max(30),
    hookTitle: z.string().min(1).max(300),
  }),
  segments: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        phase: z.enum(SCRIPT_PHASES),
        displayText: z.string().min(1).max(2500),
        ttsTranscript: z.string().min(1).max(3000),
        estimatedDurationSec: z.number().finite().positive().max(180),
      })
    )
    .min(1)
    .max(12),
  thumbnailConcepts: z.array(thumbnailConceptVariantSchema).max(6).optional(),
});

const STUDIO_SCRIPT_JSON_SCHEMA = {
  type: 'object',
  required: ['title', 'archetype', 'suggestedVoice', 'ttsStyleInstruction', 'redditCard', 'segments'],
  properties: {
    title: {
      type: 'string',
      description: 'Short viral video title in the requested language (max 90 chars).',
    },
    archetype: {
      type: 'string',
      enum: [...STORY_ARCHETYPES],
      description: 'Narrative archetype matching the subreddit.',
    },
    suggestedVoice: {
      type: 'string',
      enum: [...STUDIO_VOICES],
      description: 'Best matching voice persona for the story tone.',
    },
    ttsStyleInstruction: {
      type: 'string',
      description: 'Concise turn-level TTS delivery style in English (max 200 chars).',
    },
    redditCard: {
      type: 'object',
      required: ['subreddit', 'author', 'upsLabel', 'commentsLabel', 'hookTitle'],
      properties: {
        subreddit: { type: 'string' },
        author: { type: 'string' },
        upsLabel: { type: 'string' },
        commentsLabel: { type: 'string' },
        hookTitle: {
          type: 'string',
          description: 'Punchy hook title displayed inside the Reddit card overlay.',
        },
      },
    },
    segments: {
      type: 'array',
      description: 'Ordered narration segments covering hook, setup, tension, climax, and cta.',
      items: {
        type: 'object',
        required: ['id', 'phase', 'displayText', 'ttsTranscript', 'estimatedDurationSec'],
        properties: {
          id: { type: 'string' },
          phase: { type: 'string', enum: [...SCRIPT_PHASES] },
          displayText: {
            type: 'string',
            description: 'Clean on-screen caption text WITHOUT any <...> vocal tags.',
          },
          ttsTranscript: {
            type: 'string',
            description:
              'Spoken narration text using UPPERCASE emphasis, ellipses "...", and inline vocal tags like <short pause>, <long pause>, <breath>, <sigh>.',
          },
          estimatedDurationSec: {
            type: 'number',
            description: 'Estimated spoken duration of this segment in seconds.',
          },
        },
      },
    },
  },
};

const ARCHETYPE_VOICE_FALLBACK: Record<StoryArchetype, StudioVoiceName> = {
  revenge: 'Fenrir',
  ulpt: 'Puck',
  confession: 'Enceladus',
  boru: 'Algenib',
  mystery: 'Charon',
  general: 'Zephyr',
};

const DURATION_GUIDANCE: Record<GenerateScriptRequest['options']['targetDuration'], string> = {
  short_60: '55-65 seconds total (~140-165 spoken words, 5 tight segments).',
  medium_120: '110-130 seconds total (~280-330 spoken words, 5-7 punchy segments).',
  long_180: '165-190 seconds total (~420-480 spoken words, 7-9 rich segments).',
};

const TENSION_GUIDANCE: Record<GenerateScriptRequest['options']['tensionLevel'], string> = {
  high_suspense: 'escalating suspense, crisp pacing, strategic pauses before every reveal',
  explosive_drama: 'explosive emotional drama, sharp disbelief, vivid confrontation beats',
  cold_revenge: 'calm, calculating, icy poetic-justice delivery with devastating payoff',
  mystery_creep: 'low, unsettling, eerie atmosphere focusing on uncanny details and lingering dread',
};

function formatSubreddit(subreddit: string): string {
  const clean = subreddit.trim();
  if (!clean) return 'r/reddit';
  return clean.startsWith('r/') ? clean : `r/${clean.replace(/^\/?r\//i, '')}`;
}

function formatCompactCount(count: number | undefined, fallbackLabel?: string): string {
  if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
    if (count >= 1_000_000) {
      return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
    }
    if (count >= 1_000) {
      return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
    }
    return String(Math.round(count));
  }
  return (fallbackLabel || '0').trim() || '0';
}

function stripVocalTags(text: string): string {
  return text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function detectArchetype(subreddit: string): StoryArchetype {
  const normalized = subreddit.toLowerCase();
  if (
    normalized.includes('maliciouscompliance') ||
    normalized.includes('prorevenge') ||
    normalized.includes('nuclearrevenge') ||
    normalized.includes('pettyrevenge')
  ) {
    return 'revenge';
  }
  if (normalized.includes('unethicallifeprotips') || normalized.includes('ulpt')) {
    return 'ulpt';
  }
  if (
    normalized.includes('amithedevil') ||
    normalized.includes('confession') ||
    normalized.includes('trueoffmychest') ||
    normalized.includes('amitheasshole')
  ) {
    return 'confession';
  }
  if (normalized.includes('bestofredditorupdates') || normalized.includes('adultery')) {
    return 'boru';
  }
  if (
    normalized.includes('letsnotmeet') ||
    normalized.includes('scams') ||
    normalized.includes('glitch_in_the_matrix') ||
    normalized.includes('nosleep')
  ) {
    return 'mystery';
  }
  return 'general';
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

function buildPrompt(request: GenerateScriptRequest): string {
  const { post, options } = request;
  const subreddit = formatSubreddit(post.subreddit);
  const detectedArchetype = detectArchetype(subreddit);
  const languageLabel =
    options.language === 'pt-BR' ? 'Brazilian Portuguese (pt-BR)' : 'US English (en-US)';
  const commentsBlock =
    post.top_comments && post.top_comments.length > 0
      ? post.top_comments
          .map(
            (comment, idx) =>
              `${idx + 1}. u/${comment.author} (${comment.ups ?? 0} ups): ${comment.body}`
          )
          .join('\n')
      : 'No top comments provided.';

  return [
    'You are an elite viral Reddit storytelling scriptwriter and TTS voice director.',
    'Adapt the source Reddit post into a high-retention narrated video script following the JSON schema strictly.',
    '',
    '## Retention Narrative Archetypes (from subreddit curation playbook)',
    '- revenge (r/MaliciousCompliance, r/ProRevenge, r/NuclearRevenge): Open the first 5 seconds with the exact abusive order or betrayal quote. Build patience step-by-step so the arrogant villain gets crushed by their own rule. Poetic-justice climax.',
    '- ulpt (r/UnethicalLifeProTips): Top comments carry the gold. Frame the hook as an impossible everyday problem and reveal the coldest loopholes/social-engineering solutions the internet gave.',
    '- confession (r/AmITheDevil, r/confession, r/TrueOffMyChest): Lean into cognitive dissonance or the heavy weight of a secret. Either open with the present-day fallout before rewinding, or keep the narrator chillingly self-righteous so viewers flood the comments.',
    '- boru (r/BestofRedditorUpdates, r/Adultery): Crisp chronological escalation from a tiny suspicious clue to chaotic updates, cold strategic maneuvers, and shocking fallout.',
    '- mystery (r/LetsNotMeet, r/Scams, r/Glitch_in_the_Matrix): Highlight the subtle detail that saved the narrator, unsettling psychological discomfort, or social-engineering breakdown. End with an open-ended question that makes viewers rewatch.',
    '- general: Strong pattern-interrupt hook, clear stakes, escalating tension, satisfying payoff, debate-provoking CTA.',
    '',
    '## Voice & TTS Rules',
    '- Write ALL spoken narration (`displayText`, `ttsTranscript`), `title`, and `redditCard.hookTitle` in: ' + languageLabel + '.',
    '- Write `ttsStyleInstruction` in concise English (e.g., "dramatic, suspenseful Reddit storyteller building tension").',
    '- `displayText` MUST be clean subtitle-ready prose with NO `<...>` tags.',
    '- `ttsTranscript` MUST carry the SAME story words as `displayText`, enhanced for Gemini 3.8 TTS using occasional UPPERCASE emphasis on key words, ellipses "...", and inline vocal tags `<short pause>`, `<long pause>`, `<breath>`, `<sigh>`. Do NOT put non-vocal sound effects.',
    '- Suggest the best voice from: Algenib (warm dramatic narrator), Enceladus (breathy/confessional/intimate), Fenrir (intense/revenge), Kore (firm/clear), Charon (deep/eerie/mystery), Sulafat (calm/calculating), Zephyr (bright/modern), Puck (wry/playful/ULPT).',
    '',
    '## Production Parameters',
    `- Aspect Ratio: ${options.aspectRatio}`,
    `- Target Duration: ${DURATION_GUIDANCE[options.targetDuration]}`,
    `- Tension Direction: ${TENSION_GUIDANCE[options.tensionLevel]}`,
    `- Suggested Archetype Hint: ${detectedArchetype}`,
    '',
    '## Source Reddit Post',
    `Subreddit: ${subreddit}`,
    `Author: u/${post.author}`,
    `Upvotes: ${post.ups ?? 0} | Comments: ${post.num_comments ?? 0}`,
    `Title: ${post.title}`,
    'Body:',
    (post.selftext || '').trim() || '(Title-only post — expand faithfully based on title and comments without fabricating unrelated subplots.)',
    '',
    'Top Comments:',
    commentsBlock,
  ].join('\n');
}

export class StudioScriptService {
  private ai: GoogleGenAI;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('Chave de API do Gemini não configurada.');
    }
    this.ai = new GoogleGenAI({ apiKey });
  }

  async execute(input: GenerateScriptRequest): Promise<GeneratedStudioScript> {
    const prompt = buildPrompt(input);
    const subreddit = formatSubreddit(input.post.subreddit);
    const fallbackArchetype = detectArchetype(subreddit);

    const interaction = await this.ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: STUDIO_SCRIPT_JSON_SCHEMA,
      },
    });

    const rawOutput = interaction.output_text;
    if (!rawOutput) {
      throw new Error('O Gemini não retornou nenhum roteiro estruturado.');
    }

    let parsedJson: unknown;
    try {
      parsedJson = parseJsonResponse(rawOutput);
    } catch {
      throw new Error('O Gemini retornou um JSON inválido para o roteiro.');
    }

    const rawResult = rawScriptResponseSchema.parse(parsedJson);
    const normalizedArchetype: StoryArchetype = rawResult.archetype || fallbackArchetype;
    const normalizedVoice: StudioVoiceName = STUDIO_VOICES.includes(rawResult.suggestedVoice)
      ? rawResult.suggestedVoice
      : ARCHETYPE_VOICE_FALLBACK[normalizedArchetype];

    const normalizedSegments: StudioScriptSegment[] = rawResult.segments.map((segment, index) => {
      const cleanDisplayText = stripVocalTags(segment.displayText);
      const safeDisplayText = cleanDisplayText || stripVocalTags(segment.ttsTranscript) || segment.displayText.trim();
      return {
        id: `seg-${index + 1}`,
        phase: segment.phase,
        displayText: safeDisplayText,
        ttsTranscript: segment.ttsTranscript.trim(),
        estimatedDurationSec: Math.max(1, Math.min(180, Math.round(segment.estimatedDurationSec))),
      };
    });

    return {
      title: rawResult.title.trim().slice(0, 200),
      archetype: normalizedArchetype,
      suggestedVoice: normalizedVoice,
      ttsStyleInstruction: rawResult.ttsStyleInstruction.trim().slice(0, 300),
      redditCard: {
        subreddit,
        author: input.post.author.replace(/^u\//i, '').trim() || 'anonymous',
        upsLabel: formatCompactCount(input.post.ups, rawResult.redditCard.upsLabel),
        commentsLabel: formatCompactCount(input.post.num_comments, rawResult.redditCard.commentsLabel),
        hookTitle: stripVocalTags(rawResult.redditCard.hookTitle).slice(0, 300) || input.post.title.slice(0, 300),
      },
      segments: normalizedSegments,
    };
  }
}
