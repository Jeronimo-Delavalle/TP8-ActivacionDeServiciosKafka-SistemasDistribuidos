export interface RetryPolicy {
  maxRetries: number;
  calculateDelay(attempt: number): number;
  shouldRetry(error: Error, attempt: number): boolean;
}

/**
 * 3 reintentos después del intento inicial: 1s, 2s y 4s (con jitter del 30%).
 * Los errores de negocio no se reintentan: se publican como eventos de dominio.
 */
export class ExponentialBackoffRetryPolicy implements RetryPolicy {
  constructor(
    public readonly maxRetries: number = 3,
    public readonly baseDelayMs: number = 1000,
    public readonly maxDelayMs: number = 30000,
  ) {}

  calculateDelay(attempt: number): number {
    const delay = this.baseDelayMs * Math.pow(2, attempt - 1);
    const jitter = Math.random() * 0.3 * delay;
    return Math.min(delay + jitter, this.maxDelayMs);
  }

  shouldRetry(error: Error, attempt: number): boolean {
    if (attempt > this.maxRetries) {
      return false;
    }
    const nonRetryableErrors = ['ValidationError', 'DuplicateKeyError', 'BusinessError'];
    return !nonRetryableErrors.some((e) => error.name.includes(e) || error.message.includes(e));
  }
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  policy: RetryPolicy,
  context?: string,
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= policy.maxRetries + 1; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;

      if (!policy.shouldRetry(lastError, attempt)) {
        throw lastError;
      }

      const delay = policy.calculateDelay(attempt);
      console.log(
        `[${context || 'Retry'}] Reintento ${attempt}/${policy.maxRetries} tras ${Math.round(delay)}ms: ${lastError.message}`,
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError!;
}
