import { getFreshIdToken } from './firebase';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export interface ApiContextHeaders {
  clubId?: string | null;
  categoryId?: string | null;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL?.trim() || '/api/v1').replace(/\/$/, '');

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const full = `${API_BASE_URL}${normalizedPath}`;
  if (!query) return full;

  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') {
      params.set(k, String(v));
    }
  }
  const qs = params.toString();
  return qs ? `${full}?${qs}` : full;
}

async function performFetch(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    formData?: FormData;
    context?: ApiContextHeaders;
    skipAuth?: boolean;
  } | undefined,
  forceTokenRefresh: boolean,
): Promise<Response> {
  const headers: Record<string, string> = {};

  if (!options?.skipAuth) {
    const token = await getFreshIdToken(forceTokenRefresh);
    if (!token) {
      throw new ApiError(
        401,
        'NO_FIREBASE_SESSION',
        'Sessão Firebase não autenticada. Faça login para acessar a plataforma.',
      );
    }
    headers.Authorization = `Bearer ${token}`;
  }

  if (options?.context?.clubId) {
    headers['X-Club-Id'] = options.context.clubId;
  }
  if (options?.context?.categoryId) {
    headers['X-Category-Id'] = options.context.categoryId;
  }

  let bodyPayload: BodyInit | undefined;
  if (options?.formData) {
    bodyPayload = options.formData;
  } else if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    bodyPayload = JSON.stringify(options.body);
  }

  try {
    return await fetch(url, {
      method: options?.method ?? 'GET',
      headers,
      body: bodyPayload,
    });
  } catch (err) {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      err instanceof Error
        ? `Falha de comunicação com o servidor: ${err.message}`
        : 'Não foi possível conectar ao servidor da API.',
    );
  }
}

export async function apiRequest<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    query?: Record<string, string | number | boolean | undefined | null>;
    body?: unknown;
    formData?: FormData;
    context?: ApiContextHeaders;
    skipAuth?: boolean;
  },
): Promise<T> {
  const url = buildUrl(path, options?.query);
  let response = await performFetch(url, options, false);

  if (response.status === 401 && !options?.skipAuth) {
    response = await performFetch(url, options, true);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const parsed = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const errPayload =
      parsed && typeof parsed === 'object' && 'error' in parsed
        ? (parsed.error as
            | { code?: string; message?: string; details?: unknown; requestId?: string }
            | undefined)
        : undefined;

    throw new ApiError(
      response.status,
      errPayload?.code || `HTTP_${response.status}`,
      errPayload?.message || `Erro inesperado do servidor (${response.status}).`,
      errPayload?.details,
      errPayload?.requestId,
    );
  }

  if (parsed === null) {
    throw new ApiError(
      response.status || 502,
      'INVALID_API_RESPONSE',
      'O servidor retornou uma resposta inválida (esperado JSON da API /api/v1).',
    );
  }

  return parsed as T;
}
