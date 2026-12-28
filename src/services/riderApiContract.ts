// Shared authenticated transport: no legacy database fallback or automatic mutation replay.
export class RiderApiError extends Error {
  status: number | null;
  code: string;
  outcomeUnknown: boolean;

  constructor(message: string, status: number | null, code: string, outcomeUnknown = false) {
    super(message);
    this.name = 'RiderApiError';
    this.status = status;
    this.code = code;
    this.outcomeUnknown = outcomeUnknown;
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
  timeoutMs?: number; // injectable only for isolated deadline tests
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

  const controller = new AbortController();
  let sent = false;
  let status: number | null = null;
  const unknown = () => request.method !== 'GET' && sent &&
    (status === null || status >= 500 || (status >= 200 && status < 300));
  const unavailable = () => new RiderApiError(
    'LocalEats Rider API is unavailable. Refresh to check the current state before retrying.',
    status, 'UNAVAILABLE', unknown(),
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(unavailable());
    }, dependencies.timeoutMs ?? 12_000);
  });
  const perform = async () => {
    let response: Response;
    try {
      const token = await user.getIdToken();
      assertSession();
      // A token fetched after the deadline must never dispatch a late mutation.
      controller.signal.throwIfAborted();
      sent = true;
      response = await dependencies.fetcher(`${apiUrl}/api/v1/rider${request.path}`, {
        method: request.method,
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer fb-${token}`,
          ...(request.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
      });
      status = response.status;
      assertSession();
    } catch (error) {
      assertSession();
      if (error instanceof RiderApiError) throw error;
      throw unavailable();
    }
    const invalid = () => new RiderApiError('LocalEats Rider API returned an invalid response.', status, 'INVALID_RESPONSE', unknown());
    if (!response.headers.get('content-type')?.includes('application/json')) throw invalid();
    let payload: unknown;
    try { payload = await response.json(); }
    catch { assertSession(); throw invalid(); }
    assertSession();
    if (!isRecord(payload)) throw invalid();
    if (!response.ok || payload.success !== true) {
      const errorPayload = isRecord(payload.error) ? payload.error : null;
      const code = typeof payload.code === 'string' ? payload.code
        : typeof errorPayload?.code === 'string' ? errorPayload.code : 'REQUEST_FAILED';
      throw new RiderApiError(
        typeof payload.error === 'string' ? payload.error
          : typeof errorPayload?.message === 'string' ? errorPayload.message : 'Rider request failed.',
        response.status, code,
        request.method !== 'GET' && response.status >= 500 && code !== 'DELIVERY_WRITES_DISABLED',
      );
    }
    return payload;
  };
  try {
    const result = await Promise.race([perform(), deadline]);
    assertSession();
    return result;
  } catch (error) {
    assertSession();
    throw error;
  } finally {
    clearTimeout(timer);
  }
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
  expectedRiderId?: string,
  expectedShopId?: string,
): Record<string, unknown> {
  if (!isRecord(value) || !isId(value.id) || !isId(value.shop_id) ||
      (expectedShopId !== undefined && String(value.shop_id) !== expectedShopId) ||
      (expectedOrderId !== null && String(value.id) !== expectedOrderId) ||
      value.delivery_type !== 'delivery' || value.order_type === 'collection' ||
      (value.status === 'cancelled' && value.delivery_status !== 'cancelled') ||
      typeof value.delivery_status !== 'string' ||
      !allowedStatuses.includes(value.delivery_status)) return invalidOrder();
  // Available response intentionally omits the assigned-rider field.
  if (available ? value.rider_id != null : !isId(value.rider_id) ||
      (expectedRiderId !== undefined && String(value.rider_id) !== expectedRiderId)) return invalidOrder();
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
  expectedRiderId?: string,
): Record<string, unknown>[] {
  if (!Array.isArray(value)) return invalidOrder();
  const seen = new Set<string>();
  return value.map((row) => {
    const order = validateRiderOrder(row, null, SCOPE_STATUS[scope], scope === 'available', expectedRiderId);
    const id = String(order.id);
    if (seen.has(id)) return invalidOrder();
    seen.add(id);
    return order;
  });
}

// One fenced mutation and at most one read-only reconciliation. Never queue or
// replay a command/PIN; a timeout does not prove the server rolled back.
const transitions = {
  claim: ['finding_rider', 'rider_assigned'],
  'picked-up': ['rider_assigned', 'picked_up'],
  delivering: ['picked_up', 'delivering'],
  delivered: ['delivering', 'delivered'],
} as const;
type DeliveryAction = keyof typeof transitions;
interface DeliveryCommand {
  order_id: string;
  rider_id?: string;
  shop_id?: string;
  from?: string;
  delivery_pin?: string;
}
const pendingCommands = new Set<string>();

export async function executeRiderCommand(
  dependencies: RiderApiDependencies,
  action: DeliveryAction,
  command: DeliveryCommand,
): Promise<Record<string, unknown>> {
  const { order_id: orderId, rider_id: riderId, shop_id: shopId, from } = command;
  if (![orderId, riderId, shopId].every(isId) || from !== transitions[action][0]) {
    throw new RiderApiError('Refresh the verified assignment before continuing.', null, 'INVALID_STEP');
  }
  const pin = command.delivery_pin?.trim();
  if (action === 'delivered' && !pin) {
    throw new RiderApiError('Enter the customer delivery PIN or QR proof.', null, 'PROOF_REQUIRED');
  }
  const session = dependencies.getCurrentUser();
  if (!session) throw new RiderApiError('Sign in to continue.', 401, 'UNAUTHENTICATED');
  const key = JSON.stringify([session.uid, orderId]);
  if (pendingCommands.has(key)) throw new RiderApiError('Still checking this delivery.', null, 'BUSY');
  const assertSession = () => {
    if (dependencies.getCurrentUser() !== session) throw sessionChanged();
  };
  const fenced = { ...dependencies, getCurrentUser: () => {
    assertSession();
    return session;
  } };
  const path = `/orders/${encodeURIComponent(orderId)}`;
  const verify = (value: unknown) => validateRiderOrder(
    value, orderId, [transitions[action][1]], false, riderId, shopId,
  );
  pendingCommands.add(key);
  try {
    try {
      const payload = await requestRiderPayload(fenced, {
        path: `${path}/${action}`, method: 'POST', body: action === 'delivered' ? { delivery_pin: pin } : {},
      });
      assertSession();
      return verify(payload.order);
    } catch (error) {
      assertSession();
      if (!(error instanceof RiderApiError) ||
          !(error.outcomeUnknown || (error.code === 'INVALID_RESPONSE' && error.status === null))) throw error;
      try {
        const payload = await requestRiderPayload(fenced, { path, method: 'GET' });
        assertSession();
        return verify(payload.order);
      } catch (recoveryError) {
        assertSession();
        if (recoveryError instanceof RiderApiError &&
            (recoveryError.status === 401 || recoveryError.status === 403)) throw recoveryError;
        throw new RiderApiError('Delivery outcome unconfirmed. Refresh this assignment before trying again.', null, 'UNCONFIRMED');
      }
    }
  } finally {
    pendingCommands.delete(key);
  }
}
