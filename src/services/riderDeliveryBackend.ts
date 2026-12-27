import {createDeliveryFlow, type Action, type Row} from "./deliveryFlow";
import { getAuth } from "firebase/auth";
import { getFirebaseApp } from "../lib/firebase";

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

const flow = createDeliveryFlow({
  base: import.meta.env.VITE_LOCALEATS_API_URL?.replace(/\/$/, "") ?? "",
  identity: () => {
    const app = getFirebaseApp();
    return app ? getAuth(app).currentUser : null;
  },
  online: () => navigator.onLine,
  send: fetch.bind(globalThis),
});

type Context = {shop_id?: string; from?: string; rider_id?: string; order_id: string; delivery_pin?: string};
const callRiderOrderApi = async (params:Context, action:Action):Promise<BackendResponse<Row>> => {
  const result = await flow.change(action,params.order_id,params.rider_id ?? "",params.shop_id ?? "",
    params.from ?? "",params.delivery_pin);
  if ("error" in result) return result;
  return {success:true,data:{...result.data,order_type:"delivery",id:String(result.data.id),shop_id:String(result.data.shop_id)}};
};

export const fetchAvailableDeliveries = ():Promise<BackendResponse<Row[]>> => flow.list("available","");
export const fetchRiderDeliveries = (scope:"active"|"history",riderId:string):Promise<BackendResponse<Row[]>> =>
  flow.list(scope,riderId);
export const fetchRiderDelivery = (orderId:string,riderId:string):Promise<BackendResponse<Row>> =>
  flow.one(orderId,riderId);

export const claimDeliveryMission = async (
  params: ClaimMissionParams & Context,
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
  params: MarkPickedUpParams & Context,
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
  params: MarkPickedUpParams & Context,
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
  params: CompleteDeliveryParams & Context,
): Promise<BackendResponse<{ order_id: string; delivery_status: string; earnings_awarded: number; order: Record<string, unknown> }>> => {
  const result = await callRiderOrderApi(params, "delivered");
  if (!result.success || !result.data) return result as BackendResponse<never>;
  return {
    success: true,
    data: {
      order_id: String(result.data.id),
      delivery_status: String(result.data.delivery_status),
      earnings_awarded: Number(result.data.earnings_awarded ?? 0),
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
