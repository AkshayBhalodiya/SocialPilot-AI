import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function jsonSuccess<T extends Record<string, unknown>>(
  data: T,
  status = 200
): NextResponse {
  return NextResponse.json({ success: true, ...data }, { status });
}

export function jsonError(
  code: string,
  message: string,
  status = 400,
  details?: unknown
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof ZodError) {
    return jsonError('VALIDATION_ERROR', 'Invalid request payload', 400, err.flatten());
  }

  if (err instanceof Error) {
    // Avoid leaking internal secrets in error messages
    const safeMessage = err.message.replace(/sk-[a-zA-Z0-9_-]+/g, '[REDACTED]');
    return jsonError('INTERNAL_ERROR', safeMessage, 500);
  }

  return jsonError('INTERNAL_ERROR', 'An unexpected error occurred', 500);
}
