import { getAuth } from "firebase/auth";
import { getFirebaseApp } from "../lib/firebase";
import { RiderApiError, executeRiderCommand, requestRiderPayload, validateRiderOrder, validateRiderOrders } from "./riderApiContract";

export interface BackendResponse<T = unknown> {
  success: boolean;
  data?: T;
  order_id?: string;
  delivery_status?: string;
  earnings_awarded?: number;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface ClaimMissionParams {
  order_id: string;
  rider_id?: string;
  shop_id?: string;
  from?: string;
  p_rider_name?: string;
  p_rider_phone?: string;
}

export interface MarkPickedUpParams {
  order_id: string;
  rider_id?: string;
  shop_id?: string;
  from?: string;
}

export interface CompleteDeliveryParams {
  order_id: string;
  delivery_pin?: string;
  rider_id?: string;
  shop_id?: string;
  from?: string;
}

export interface IncrementRiderStatsParams {
  order_id?: string;
  rider_id?: string;
}

const apiError = (code: string, message: string): BackendResponse<never> => ({
  success: false,
  error: { code, message },
});

// Use main's existing authenticated transport for both reads and commands.
const dependencies = () => {
  const app = getFirebaseApp();
  return {
    apiUrl: import.meta.env.VITE_LOCALEATS_API_URL,
    getCurrentUser: () => app ? getAuth(app).currentUser : null,
    fetcher: fetch,
  };
};
const request = (path: string) => requestRiderPayload(dependencies(), {
  path: `/orders/${path}`, method: 'GET',
});

const reportApiError = (error: unknown): BackendResponse<never> => error instanceof RiderApiError
  ? apiError(error.code, error.message)
  : apiError("UNAVAILABLE", "LocalEats rider service is unavailable. Refresh before retrying.");

const callRiderOrderApi = async (
  params: ClaimMissionParams | MarkPickedUpParams | CompleteDeliveryParams,
  action: 'claim' | 'picked-up' | 'delivering' | 'delivered',
): Promise<BackendResponse<Record<string, unknown>>> => {
  try {
    // Legacy callers without verified rider/shop/previous state cannot mutate.
    return { success: true, data: await executeRiderCommand(dependencies(), action, params) };
  } catch (error) {
    return reportApiError(error);
  }
};

const getRiderOrderList = async (
  scope: "available" | "active" | "history",
  riderId?: string,
): Promise<BackendResponse<Record<string, unknown>[]>> => {
  try {
    if (scope !== "available" && !riderId) return apiError("INVALID_ARGUMENT", "Verified rider required.");
    const payload = await request(scope === "available" ? "available" : `mine?scope=${scope}`);
    return { success: true, data: validateRiderOrders(payload.orders, scope, riderId) };
  } catch (error) {
    return reportApiError(error);
  }
};

export const fetchAvailableDeliveries = () => getRiderOrderList("available");

export const fetchRiderDeliveries = (scope: "active" | "history", riderId: string) => getRiderOrderList(scope, riderId);

export const fetchRiderDelivery = async (
  orderId: string, riderId: string,
): Promise<BackendResponse<Record<string, unknown>>> => {
  if (!orderId.trim() || !riderId) return apiError("INVALID_ARGUMENT", "Verified order and rider required.");
  try {
    const payload = await request(encodeURIComponent(orderId));
    const order = validateRiderOrder(payload.order, orderId, [
      "rider_assigned", "picked_up", "delivering", "delivered", "cancelled",
    ], false, riderId);
    return { success: true, data: order };
  } catch (error) {
    return reportApiError(error);
  }
};

export const claimDeliveryMission = async (
  params: ClaimMissionParams,
): Promise<BackendResponse<{ order_id: string; delivery_status: string; order: Record<string, unknown> }>> => {
  const result = await callRiderOrderApi(params, "claim");
  if (!result.success || !result.data) return result as BackendResponse<never>;
  return {
    success: true,
    data: {
      order_id: String(result.data.id),
      delivery_status: String(result.data.delivery_status),
      order: result.data,
    },
  };
};

export const markOrderPickedUp = async (
  params: MarkPickedUpParams,
): Promise<BackendResponse<{ order_id: string; delivery_status: string; order: Record<string, unknown> }>> => {
  const result = await callRiderOrderApi(params, "picked-up");
  if (!result.success || !result.data) return result as BackendResponse<never>;
  return {
    success: true,
    data: {
      order_id: String(result.data.id),
      delivery_status: String(result.data.delivery_status),
      order: result.data,
    },
  };
};

export const markOrderDelivering = async (
  params: MarkPickedUpParams,
): Promise<BackendResponse<{ order_id: string; delivery_status: string; order: Record<string, unknown> }>> => {
  const result = await callRiderOrderApi(params, "delivering");
  if (!result.success || !result.data) return result as BackendResponse<never>;
  return {
    success: true,
    data: {
      order_id: String(result.data.id),
      delivery_status: String(result.data.delivery_status),
      order: result.data,
    },
  };
};

export const completeDelivery = async (
  params: CompleteDeliveryParams,
): Promise<BackendResponse<{ order_id: string; delivery_status: string; earnings_awarded: number; order: Record<string, unknown> }>> => {
  const result = await callRiderOrderApi(params, "delivered");
  if (!result.success || !result.data) return result as BackendResponse<never>;
  return {
    success: true,
    data: {
      order_id: String(result.data.id),
      delivery_status: String(result.data.delivery_status),
      // The current API returns the confirmed order, not a separate earnings receipt.
      // Never infer a credit from delivery_fee or a client-supplied value.
      earnings_awarded: 0,
      order: result.data,
    },
  };
};

export const incrementRiderStats = async (
  _params: IncrementRiderStatsParams,
): Promise<BackendResponse<{ rider_id: string; total_earnings: number; total_deliveries: number }>> => {
  void _params;
  return apiError(
    "SERVER_MANAGED",
    "Rider statistics are updated only by authoritative delivery completion.",
  );
};
