import axios, { AxiosError } from 'axios';

export interface RedditTopComment {
  author: string;
  body: string;
  ups: number;
}

export interface RedditStoryItem {
  id: string;
  subreddit: string;
  title: string;
  author: string;
  ups: number;
  num_comments: number;
  permalink: string;
  selftext: string;
  top_comments?: RedditTopComment[];
}

// Alias legado para compatibilidade com importações existentes
export type IRedditResponse = RedditStoryItem;

interface IRedditRawPostData {
  id?: string;
  name?: string;
  subreddit?: string;
  subreddit_name_prefixed?: string;
  title?: string;
  author?: string;
  ups?: number;
  num_comments?: number;
  permalink?: string;
  selftext?: string;
  crosspost_parent_list?: Array<{
    selftext?: string;
  }>;
}

interface IRedditRawCommentData {
  author?: string;
  body?: string;
  ups?: number;
  stickied?: boolean;
}

interface IRedditRawChild<T = IRedditRawPostData> {
  kind?: string;
  data?: T;
}

interface IRedditRawListing<T = IRedditRawPostData> {
  data?: {
    children?: Array<IRedditRawChild<T>>;
  };
}

const MAX_SELFTEXT_CHARS = 12000;
const MAX_COMMENT_CHARS = 800;
const MAX_TOP_COMMENTS = 5;
const MAX_POSTS = 50;

function formatSubreddit(raw?: string, prefixed?: string): string {
  const value = (prefixed || raw || '').trim();
  if (!value) return 'r/reddit';
  return value.startsWith('r/') ? value : `r/${value.replace(/^\/?r\//i, '')}`;
}

function buildRedditJsonUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const parsed = new URL(trimmed);
  let pathname = parsed.pathname.replace(/\/+$/, '');
  if (pathname.endsWith('.json')) {
    pathname = pathname.slice(0, -5).replace(/\/+$/, '');
  }
  parsed.pathname = `${pathname}/.json`;
  return parsed.toString();
}

function extractTopComments(rawData: unknown): RedditTopComment[] | undefined {
  if (!Array.isArray(rawData) || rawData.length < 2) {
    return undefined;
  }

  const commentListing = rawData[1] as IRedditRawListing<IRedditRawCommentData>;
  const children = commentListing?.data?.children;
  if (!Array.isArray(children)) {
    return undefined;
  }

  const comments: RedditTopComment[] = [];
  for (const child of children) {
    if (comments.length >= MAX_TOP_COMMENTS) break;
    if (child?.kind !== 't1' || !child.data) continue;
    if (child.data.stickied) continue;

    const body = typeof child.data.body === 'string' ? child.data.body.trim() : '';
    if (!body || body === '[deleted]' || body === '[removed]') continue;

    comments.push({
      author: child.data.author || 'Anônimo',
      body: body.slice(0, MAX_COMMENT_CHARS),
      ups: Number(child.data.ups) || 0,
    });
  }

  return comments.length > 0 ? comments : undefined;
}

export class RedditService {
  private maxRetries = 3;
  private retryDelayMs = 2500; // Delay estrito para rate-limit

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async execute(url: string): Promise<RedditStoryItem[]> {
    let attempt = 1;
    const targetUrl = buildRedditJsonUrl(url);

    while (attempt <= this.maxRetries) {
      try {
        const response = await axios.get<IRedditRawListing | IRedditRawListing[]>(targetUrl, {
          timeout: 30000, // Timeout de 30 segundos
          maxContentLength: 10 * 1024 * 1024, // Limite de segurança para 512MB RAM
          headers: {
            'User-Agent': 'DopeStudioContentHub:v1.0.0 (by /u/anonymous)',
            Accept: 'application/json',
          },
        });

        const rawData = response.data;
        const isSinglePostPayload = Array.isArray(rawData);

        let children: Array<IRedditRawChild<IRedditRawPostData>> | undefined;
        if (isSinglePostPayload) {
          const firstPayload = rawData[0] as IRedditRawListing<IRedditRawPostData> | undefined;
          children = firstPayload?.data?.children;
        } else {
          children = rawData?.data?.children;
        }

        const safeChildren = Array.isArray(children) ? children.slice(0, MAX_POSTS) : [];
        const topComments = isSinglePostPayload ? extractTopComments(rawData) : undefined;

        // Projeção estrita de campos para manter o consumo abaixo de 512MB de RAM
        return safeChildren
          .filter((child) => Boolean(child?.data))
          .map((post, index) => {
            const data = post.data as IRedditRawPostData;
            const rawSelftext =
              data.selftext ||
              data.crosspost_parent_list?.[0]?.selftext ||
              '';
            const permalink = data.permalink
              ? data.permalink.startsWith('http')
                ? data.permalink
                : `https://reddit.com${data.permalink}`
              : '#';

            const item: RedditStoryItem = {
              id: data.id || data.name || `post-${index + 1}`,
              subreddit: formatSubreddit(data.subreddit, data.subreddit_name_prefixed),
              title: data.title || 'Sem título',
              author: data.author || 'Anônimo',
              ups: Number(data.ups) || 0,
              num_comments: Number(data.num_comments) || 0,
              permalink,
              selftext: rawSelftext.slice(0, MAX_SELFTEXT_CHARS),
            };

            if (isSinglePostPayload && index === 0 && topComments) {
              item.top_comments = topComments;
            }

            return item;
          });
      } catch (error: unknown) {
        let errorDetails = error instanceof Error ? error.message : String(error);

        if (axios.isAxiosError(error)) {
          const axiosError = error as AxiosError;
          if (axiosError.code === 'ECONNABORTED') {
            errorDetails = 'Timeout de 30s esgotado';
          } else if (axiosError.response) {
            errorDetails = `Status Code: ${axiosError.response.status}`;
          }
        }

        console.warn(`[Reddit Service] Falha na tentativa ${attempt}/${this.maxRetries} | Detalhes: ${errorDetails}`);

        if (attempt < this.maxRetries) {
          await this.sleep(this.retryDelayMs);
        }
      }

      attempt++;
    }

    throw new Error(
      `A rede do Reddit bloqueou a requisição após ${this.maxRetries} tentativas devido a restrições de segurança do firewall deles.`
    );
  }
}
