type ReadToken = { scope: string; generation: number; sequence: number };
export function createRiderReadGate() {
  let generation = 0, sequence = 0;
  const pending = new Map<string, ReadToken>();
  return {
    begin(scope: string): ReadToken | null {
      if (pending.has(scope)) return null;
      const token = { scope, generation, sequence: ++sequence };
      pending.set(scope, token);
      return token;
    },
    current(token: ReadToken) {
      return token.generation === generation && pending.get(token.scope) === token;
    },
    end(token: ReadToken) {
      if (pending.get(token.scope) === token) pending.delete(token.scope);
    },
    invalidate(scope: string) { pending.delete(scope); },
    reset() {
      generation++;
      pending.clear();
    },
    generation: () => generation,
  };
}

export type LocalRiderPosition = {
  latitude: number; longitude: number; accuracy: number; timestamp: number; mocked: boolean;
  heading?: number | null; speed?: number | null;
};

export function shouldWatchRider(online: boolean, verification: string | undefined, visible: boolean) {
  return online && verification === 'approved' && visible;
}

export function acceptLocalPosition(point: LocalRiderPosition, previous: LocalRiderPosition | null, now: number, eco: boolean) {
  if (![point.latitude, point.longitude, point.accuracy, point.timestamp, now].every(Number.isFinite)
    || Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180
    || point.accuracy < 0 || point.accuracy > 100 || point.mocked
    || point.timestamp > now + 5_000 || now - point.timestamp > 60_000) return false;
  if (!previous) return true;
  if (point.timestamp < previous.timestamp) return false;
  return point.timestamp - previous.timestamp >= (eco ? 30_000 : 8_000);
}

export function shouldRefreshRider(visible: boolean, online: boolean, hasWork: boolean, elapsedMs: number) {
  return visible && online && hasWork && elapsedMs >= 30_000;
}

export function normalizeRiderPairingCode(input: string) {
  const code = input.trim();
  return /^\d{6}$/.test(code) ? code : null;
}

export function riderOrderForView(order: Record<string, unknown>) {
  if (order.delivery_type !== 'delivery') throw new Error('Not a confirmed delivery.');
  return { ...order, order_type: 'delivery', id: String(order.id) };
}

export function formatRiderDistance(value: unknown): string {
  if (value === null || value === undefined || value === '' || (typeof value !== 'number' && typeof value !== 'string')) return 'Unavailable';
  const distance = Number(value);
  return Number.isFinite(distance) && distance >= 0 ? `${distance.toFixed(1)} km` : 'Unavailable';
}
