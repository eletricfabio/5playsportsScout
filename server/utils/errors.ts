export interface ErrorResponsePayload {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown,
    isOperational = true,
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Autenticação necessária.', code = 'UNAUTHORIZED', details?: unknown) {
    super(401, code, message, details);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Acesso negado para este recurso ou perfil.', code = 'FORBIDDEN', details?: unknown) {
    super(403, code, message, details);
  }
}

export class LgpdConsentRequiredError extends AppError {
  constructor(
    message = 'Consentimento LGPD ativo não localizado para o escopo solicitado.',
    details?: unknown,
  ) {
    super(403, 'LGPD_CONSENT_REQUIRED', message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Recurso não encontrado.', code = 'NOT_FOUND', details?: unknown) {
    super(404, code, message, details);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Dados de entrada inválidos.', details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflito com registro existente.', code = 'CONFLICT', details?: unknown) {
    super(409, code, message, details);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = 'Limite de requisições excedido. Tente novamente em instantes.') {
    super(429, 'RATE_LIMIT_EXCEEDED', message);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'Serviço temporariamente indisponível.', code = 'SERVICE_UNAVAILABLE') {
    super(503, code, message);
  }
}

export function formatErrorResponse(
  code: string,
  message: string,
  requestId?: string,
  details?: unknown,
): ErrorResponsePayload {
  return {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      ...(requestId ? { requestId } : {}),
    },
  };
}
