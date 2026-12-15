import {
  GenerateRequestBody,
  GenerateResponseBody,
  ApiErrorResponse,
  SceneType,
  ToneType,
  ReplyOption
} from './types';
import { buildSystemPrompt, buildUserPrompt } from './prompts';

export interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  FALLBACK_MODEL?: string;
  AI_PROVIDER?: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonResponse(data: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function errorResponse(message: string, status: number = 400, details?: unknown): Response {
  const body: ApiErrorResponse = { error: message };
  if (details !== undefined) {
    body.details = details;
  }
  return jsonResponse(body, status);
}

function validateRequest(body: Partial<GenerateRequestBody>): string | null {
  const validScenes: SceneType[] = ['rent', 'refund', 'marketplace', 'work'];
  const validTones: ToneType[] = ['polite', 'firm', 'assertive'];

  if (!body.scene || !validScenes.includes(body.scene)) {
    return `Invalid or missing 'scene'. Must be one of: ${validScenes.join(', ')}`;
  }

  if (!body.tone || !validTones.includes(body.tone)) {
    return `Invalid or missing 'tone'. Must be one of: ${validTones.join(', ')}`;
  }

  const hasText = typeof body.text === 'string' && body.text.trim().length > 0;
  const hasImage = typeof body.imageBase64 === 'string' && body.imageBase64.trim().length > 0;

  if (!hasText && !hasImage) {
    return "At least one of 'text' or 'imageBase64' must be provided.";
  }

  return null;
}

function parseBase64Image(dataUrl: string): { mimeType: string; data: string } {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (match) {
    return {
      mimeType: match[1],
      data: match[2],
    };
  }
  return {
    mimeType: 'image/jpeg',
    data: dataUrl.replace(/^data:image\/[a-zA-Z+]+;base64,/, ''),
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: CORS_HEADERS,
      });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return jsonResponse({
        status: 'ok',
        model: env.GEMINI_MODEL || 'gemini-3.8-flash',
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/generate') {
      try {
        const apiKey = env.GEMINI_API_KEY;
        if (!apiKey) {
          return errorResponse('API Key configuration error on server.', 500);
        }

        let body: Partial<GenerateRequestBody>;
        try {
          body = (await request.json()) as Partial<GenerateRequestBody>;
        } catch {
          return errorResponse('Invalid JSON in request body.', 400);
        }

        const validationError = validateRequest(body);
        if (validationError) {
          return errorResponse(validationError, 400);
        }

        const scene = body.scene!;
        const tone = body.tone!;
        const text = body.text;
        const imageBase64 = body.imageBase64;
        const history = body.history;

        const hasImage = Boolean(imageBase64 && imageBase64.trim().length > 0);
        const hasHistory = Boolean(history && history.length > 0);

        const systemPrompt = buildSystemPrompt(scene, tone, hasHistory);
        const userPrompt = buildUserPrompt(text, hasImage, history);

        const contentsParts: Array<Record<string, unknown>> = [];

        if (hasImage) {
          const parsedImage = parseBase64Image(imageBase64!);
          contentsParts.push({
            inlineData: {
              mimeType: parsedImage.mimeType,
              data: parsedImage.data,
            },
          });
        }

        contentsParts.push({ text: userPrompt });

        const model = env.GEMINI_MODEL || 'gemini-3.8-flash';
        const geminiApiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

        const payload = {
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: contentsParts,
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.7,
          },
        };

        const geminiResponse = await fetch(geminiApiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (!geminiResponse.ok) {
          return errorResponse('Failed to generate response from upstream AI service.', 502);
        }

        const geminiData = (await geminiResponse.json()) as any;
        const candidateText =
          geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!candidateText) {
          return errorResponse('Empty response received from upstream AI service.', 502);
        }

        let parsedJson: any;
        try {
          parsedJson = JSON.parse(candidateText);
        } catch {
          const cleanedText = candidateText
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/i, '')
            .replace(/\s*```$/, '')
            .trim();
          try {
            parsedJson = JSON.parse(cleanedText);
          } catch {
            return errorResponse('Failed to parse AI response as valid JSON.', 502);
          }
        }

        if (
          !parsedJson ||
          typeof parsedJson.summary !== 'string' ||
          !Array.isArray(parsedJson.options) ||
          parsedJson.options.length !== 3
        ) {
          return errorResponse(
            'Upstream AI response structure did not match expected format.',
            502
          );
        }

        const validIds = ['A', 'B', 'C'];
        const isValidOptions = parsedJson.options.every(
          (opt: ReplyOption, index: number) =>
            opt &&
            opt.id === validIds[index] &&
            typeof opt.strategy === 'string' &&
            typeof opt.tag === 'string' &&
            typeof opt.reply === 'string'
        );

        if (!isValidOptions) {
          return errorResponse(
            'Upstream AI options array is missing required fields.',
            502
          );
        }

        const responseBody: GenerateResponseBody = {
          summary: parsedJson.summary,
          options: parsedJson.options as [ReplyOption, ReplyOption, ReplyOption],
        };

        return jsonResponse(responseBody, 200);
      } catch (err) {
        return errorResponse(
          'An unexpected error occurred while processing the request.',
          500
        );
      }
    }

    return errorResponse('Not Found', 404);
  },
};
