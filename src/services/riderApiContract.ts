// Shared authenticated transport: no legacy database fallback or automatic mutation replay.
export class RiderApiError extends Error {
  status: number | null;
  code: string;

  constructor(message: string, status: number | null, code: string) {
    super(message);
    this.name = 'RiderApiError';
    this.status = status;
    this.code = code;
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export const isId = (value: unknown): value is string | number =>
  (typeof value === 'string' && value.trim().length > 0) ||
  (typeof value === 'number' && Number.isSafeInteger(value) && value > 0);

interface RiderApiUser {
  uid: string;
  getIdToken(): Promise<string>;
}

interface RiderApiDependencies {
  apiUrl?: string;
  getCurrentUser(): RiderApiUser | null;
  fetcher: typeof fetch;
}

interface RiderApiRequest {
  path: string;
  method: 'GET' | 'POST' | 'PATCH';
  body?: Record<string, unknown>;
}

const sessionChanged = () => new RiderApiError(
  'Your sign-in changed. Refresh to check the current delivery or profile.',
  401,
  'SESSION_CHANGED',
);

export async function requestRiderPayload(
  dependencies: RiderApiDependencies,
  request: RiderApiRequest,
): Promise<Record<string, unknown>> {
  const apiUrl = dependencies.apiUrl?.trim().replace(/\/+$/, '');
  if (!apiUrl) {
    throw new RiderApiError('LocalEats Rider API is not configured.', null, 'NOT_CONFIGURED');
  }
  const user = dependencies.getCurrentUser();
  if (!user) throw new RiderApiError('Sign in to continue.', 401, 'UNAUTHENTICATED');
  const uid = user.uid;
  const assertSession = () => {
    const current = dependencies.getCurrentUser();
    // Object identity intentionally rejects a new session for the same UID too.
    if (current !== user || current.uid !== uid) throw sessionChanged();
  };

  let response: Response;
  try {
    const token = await user.getIdToken();
    assertSession();
    // Browser fetch must not receive the dependency object as its receiver.
    const {fetcher}=dependencies;
    response = await fetcher(`${apiUrl}/api/v1/rider${request.path}`, {
      method: request.method,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      headers: {
        Authorization: `Bearer fb-${token}`,
        ...(request.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
    });
    assertSession();
  } catch (error) {
    assertSession();
    if (error instanceof RiderApiError) throw error;
    throw new RiderApiError(
      'LocalEats Rider API is unavailable. Refresh to check the current state before retrying.',
      null,
      'UNAVAILABLE',
    );
  }

  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new RiderApiError('LocalEats Rider API returned an invalid response.', response.status, 'INVALID_RESPONSE');
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    assertSession();
    throw new RiderApiError('LocalEats Rider API returned invalid JSON.', response.status, 'INVALID_RESPONSE');
  }
  assertSession();
  if (!isRecord(payload)) {
    throw new RiderApiError('LocalEats Rider API returned an invalid response.', response.status, 'INVALID_RESPONSE');
  }
  if (!response.ok || payload.success !== true) {
    const errorPayload = isRecord(payload.error) ? payload.error : null;
    throw new RiderApiError(
      typeof payload.error === 'string'
        ? payload.error
        : typeof errorPayload?.message === 'string' ? errorPayload.message : 'Rider request failed.',
      response.status,
      typeof payload.code === 'string'
        ? payload.code
        : typeof errorPayload?.code === 'string' ? errorPayload.code : 'REQUEST_FAILED',
    );
  }
  return payload;
}

const invalidOrder = (): never => {
  throw new RiderApiError(
    'The server did not confirm the requested delivery. Refresh before retrying.',
    null,
    'INVALID_RESPONSE',
  );
};

export function validateRiderOrder(
  value: unknown,
  expectedOrderId: string | null,
  allowedStatuses: readonly string[],
  available = false,
): Record<string, unknown> {
  if (!isRecord(value) || !isId(value.id) ||
      (expectedOrderId !== null && String(value.id) !== expectedOrderId) ||
      value.delivery_type !== 'delivery' ||
      typeof value.delivery_status !== 'string' ||
      !allowedStatuses.includes(value.delivery_status)) return invalidOrder();
  // Available response intentionally omits the assigned-rider field.
  if (available ? value.rider_id != null : !isId(value.rider_id)) return invalidOrder();
  return value;
}

const SCOPE_STATUS = {
  available: ['finding_rider'],
  active: ['rider_assigned', 'picked_up', 'delivering'],
  history: ['delivered'],
} as const;

export function validateRiderOrders(
  value: unknown,
  scope: keyof typeof SCOPE_STATUS,
): Record<string, unknown>[] {
  if (!Array.isArray(value)) return invalidOrder();
  const seen = new Set<string>();
  return value.map((row) => {
    const order = validateRiderOrder(row, null, SCOPE_STATUS[scope], scope === 'available');
    const id = String(order.id);
    if (seen.has(id)) return invalidOrder();
    seen.add(id);
    return order;
  });
}
