import { ApiError } from '@fal-ai/client';
import { ModelValidationError } from '../config/modelRegistry.ts';

export class AppConfigError extends Error {
  public readonly statusCode = 503;
  public readonly code = 'FAL_KEY_NOT_CONFIGURED';

  constructor(message: string) {
    super(message);
    this.name = 'AppConfigError';
  }
}

export interface FormattedApiError {
  statusCode: number;
  code: string;
  message: string;
}

function extractDetailString(body: unknown): string | undefined {
  if (!body) return undefined;
  if (typeof body === 'string') return body;
  if (typeof body !== 'object') return undefined;

  const obj = body as { detail?: unknown; message?: unknown; error?: unknown };

  if (typeof obj.detail === 'string') return obj.detail;
  if (Array.isArray(obj.detail)) {
    const parts = obj.detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const rec = item as { loc?: unknown[]; msg?: string };
          const loc = Array.isArray(rec.loc) ? rec.loc.join('.') : '';
          return loc && rec.msg ? `${loc}: ${rec.msg}` : rec.msg ?? JSON.stringify(item);
        }
        return String(item);
      })
      .filter(Boolean);
    if (parts.length > 0) return parts.join('; ');
  }
  if (typeof obj.message === 'string') return obj.message;
  if (typeof obj.error === 'string') return obj.error;
  return undefined;
}

export function formatApiError(error: unknown, fallbackMessage: string): FormattedApiError {
  if (error instanceof ModelValidationError || error instanceof AppConfigError) {
    return {
      statusCode: error.statusCode,
      code: error.code,
      message: error.message,
    };
  }

  if (error instanceof ApiError) {
    const detail = extractDetailString(error.body);
    let hint = '';
    if (error.status === 401) {
      hint = ' Check that FAL_KEY in your server .env file is valid.';
    } else if (error.status === 403) {
      hint = ' Your FAL_KEY may lack permission or credits for this endpoint.';
    } else if (error.status === 429) {
      hint = ' Rate limit reached. Please wait briefly before retrying.';
    }

    const base = detail
      ? `${error.status} ${error.message}: ${detail}`
      : `${error.status} ${error.message}`;

    return {
      statusCode: error.status >= 400 && error.status < 600 ? error.status : 502,
      code: `HTTP_${error.status}`,
      message: `${base}${hint}`.trim(),
    };
  }

  if (error instanceof Error) {
    if (error.name === 'AbortError') {
      return {
        statusCode: 499,
        code: 'CANCELLED',
        message: 'Request cancelled by user.',
      };
    }
    return {
      statusCode: 500,
      code: 'EXECUTION_ERROR',
      message: error.message || fallbackMessage,
    };
  }

  return {
    statusCode: 500,
    code: 'EXECUTION_ERROR',
    message: fallbackMessage,
  };
}
