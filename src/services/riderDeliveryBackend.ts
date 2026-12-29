import { getAuth } from "firebase/auth";
import { getFirebaseApp } from "../lib/firebase";
import { RiderApiError, requestRiderPayload, validateRiderOrder, validateRiderOrders } from "./riderApiContract";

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
  p_rider_name?: string;
  p_rider_phone?: string;
}

export interface MarkPickedUpParams {
  pickup_pin?: string;
  order_id: string;
  rider_id?: string;
}

export interface CompleteDeliveryParams {
  order_id: string;
  delivery_pin?: string;
  rider_id?: string;
}

export interface IncrementRiderStatsParams {
  order_id?: string;
  rider_id?: string;
}

const apiError = (code: string, message: string): BackendResponse<never> => ({
  success: false,
  error: { code, message },
});

const confirmedStatus = {
  claim: "rider_assigned",
  "picked-up": "picked_up",
  delivering: "delivering",
  delivered: "delivered",
} as const;

const request = (
  path: string,
  method: "GET" | "POST",
  body?: Record<string, unknown>,
) => {
  const app = getFirebaseApp();
  return requestRiderPayload({
    apiUrl: import.meta.env.VITE_LOCALEATS_API_URL,
    getCurrentUser: () => app ? getAuth(app).currentUser : null,
    fetcher: fetch,
  }, { path: `/orders/${path}`, method, body });
};

const reportApiError = (error: unknown): BackendResponse<never> => error instanceof RiderApiError
  ? apiError(error.code, error.message)
  : apiError("UNAVAILABLE", "LocalEats rider service is unavailable. Refresh before retrying.");

const callRiderOrderApi = async (
  orderId: string,
  action: keyof typeof confirmedStatus,
  body?: Record<string, unknown>,
): Promise<BackendResponse<Record<string, unknown>>> => {
  if (!orderId.trim()) return apiError("INVALID_ARGUMENT", "Missing order_id");
  try {
    const payload = await request(`${encodeURIComponent(orderId)}/${action}`, "POST", body ?? {});
    const order = validateRiderOrder(payload.order, orderId, [confirmedStatus[action]]);
    return { success: true, data: order };
  } catch (error) {
    // A lost reply is ambiguous. Read the same owned trip once, never replay a write.
    if(import.meta.env.MODE==='localride' && error instanceof RiderApiError && error.code==='UNAVAILABLE'){
      const check=await fetchRiderDelivery(orderId);
      if(check.success && check.data?.delivery_status===confirmedStatus[action])return check;
    }
    return reportApiError(error);
  }
};

const getRiderOrderList = async (
  scope: "available" | "active" | "history",
): Promise<BackendResponse<Record<string, unknown>[]>> => {
  try {
    const payload = await request(scope === "available" ? "available" : `mine?scope=${scope}`, "GET");
    return { success: true, data: validateRiderOrders(payload.orders, scope) };
  } catch (error) {
    return reportApiError(error);
  }
};

export const fetchAvailableDeliveries = () => getRiderOrderList("available");

export const fetchRiderDeliveries = (scope: "active" | "history") => getRiderOrderList(scope);

export const fetchRiderDelivery = async (
  orderId: string,
): Promise<BackendResponse<Record<string, unknown>>> => {
  if (!orderId.trim()) return apiError("INVALID_ARGUMENT", "Missing order_id");
  try {
    const payload = await request(encodeURIComponent(orderId), "GET");
    const order = validateRiderOrder(payload.order, orderId, [
      "rider_assigned", "picked_up", "delivering", "delivered", "cancelled",
    ]);
    return { success: true, data: order };
  } catch (error) {
    return reportApiError(error);
  }
};

export const claimDeliveryMission = async (
  params: ClaimMissionParams,
): Promise<BackendResponse<{ order_id: string; delivery_status: string; order: Record<string, unknown> }>> => {
  const result = await callRiderOrderApi(params.order_id, "claim");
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
  const result = await callRiderOrderApi(params.order_id, "picked-up",
    params.pickup_pin ? {pickup_pin:params.pickup_pin} : undefined);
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
  const result = await callRiderOrderApi(params.order_id, "delivering");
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
  const result = await callRiderOrderApi(params.order_id, "delivered", {
    delivery_pin: params.delivery_pin,
  });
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
