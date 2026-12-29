import { normalizeRiderPairingCode } from '../utils/riderRuntimePolicy';
import { getAuth } from 'firebase/auth';
import { getFirebaseApp } from '../lib/firebase';
import type { RiderVerificationStatus, UserVehicle } from '../types';
import { isRiderVerificationStatus } from '../utils/riderVerification';
import { isId, isRecord, RiderApiError, requestRiderPayload } from './riderApiContract';

export type { RiderVerificationStatus } from '../types';
export type RiderConnectionStatus = 'pending' | 'approved' | 'rejected';

export interface RiderAccessProfile {
  id: string | number;
  full_name: string;
  phone: string;
  vehicle_type: UserVehicle;
  verification_status: RiderVerificationStatus;
  is_online: boolean;
  status: string;
}

export interface RiderProfileInput {
  full_name: string;
  phone: string;
  vehicle_type: UserVehicle;
}

export interface RiderShopConnection {
  id: string | number;
  status: RiderConnectionStatus;
  created_at: string;
  shop: {
    id: string | number;
    name: string | null;
  };
}

export class RiderAccessError extends Error {
  status: number | null;
  code: string;

  constructor(message: string, status: number | null = null, code = 'RIDER_ACCESS_ERROR') {
    super(message);
    this.name = 'RiderAccessError';
    this.status = status;
    this.code = code;
  }
}

const isVehicle = (value: unknown): value is UserVehicle =>
  value === 'Road' || value === 'MTB' || value === 'E-Bike' || value === 'Motor' || (import.meta.env.MODE === 'localride' && value === 'Van');

const isConnectionStatus = (value: unknown): value is RiderConnectionStatus =>
  value === 'pending' || value === 'approved' || value === 'rejected';

const isProfile = (value: unknown): value is RiderAccessProfile => {
  if (!isRecord(value)) return false;
  return isId(value.id) &&
    typeof value.full_name === 'string' &&
    typeof value.phone === 'string' &&
    isVehicle(value.vehicle_type) &&
    isRiderVerificationStatus(value.verification_status) &&
    typeof value.is_online === 'boolean' &&
    typeof value.status === 'string';
};

const isConnection = (value: unknown): value is RiderShopConnection => {
  if (!isRecord(value) || !isRecord(value.shop)) return false;
  return isId(value.id) &&
    isConnectionStatus(value.status) &&
    typeof value.created_at === 'string' &&
    !Number.isNaN(Date.parse(value.created_at)) &&
    isId(value.shop.id) &&
    (value.shop.name === null || typeof value.shop.name === 'string');
};

const request = async (
  path: string,
  method: 'GET' | 'POST' | 'PATCH',
  body?: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const app = getFirebaseApp();
  try {
    return await requestRiderPayload({
      apiUrl: import.meta.env.VITE_LOCALEATS_API_URL,
      getCurrentUser: () => app ? getAuth(app).currentUser : null,
      fetcher: fetch,
    }, { path, method, body });
  } catch (error) {
    if (error instanceof RiderApiError) {
      throw new RiderAccessError(error.message, error.status, error.code);
    }
    throw new RiderAccessError('Unable to reach the LocalEats Rider API.', null, 'UNAVAILABLE');
  }
};

export const getRiderProfile = async (): Promise<RiderAccessProfile> => {
  const payload = await request('/profile', 'GET');
  if (!isProfile(payload.profile)) {
    throw new RiderAccessError('LocalEats Rider API returned an invalid profile.', null, 'INVALID_RESPONSE');
  }
  return payload.profile;
};

export const saveRiderProfile = async (input: RiderProfileInput): Promise<RiderAccessProfile> => {
  const payload = await request('/profile', 'POST', {
    full_name: input.full_name,
    phone: input.phone,
    vehicle_type: input.vehicle_type,
  });
  if (!isProfile(payload.profile)) {
    throw new RiderAccessError('LocalEats Rider API did not confirm the profile.', null, 'INVALID_RESPONSE');
  }
  return payload.profile;
};

export const setRiderAvailability = async (isOnline: boolean): Promise<RiderAccessProfile> => {
  const payload = await request('/availability', 'PATCH', { is_online: isOnline });
  if (!isProfile(payload.profile) || payload.profile.is_online !== isOnline ||
      (isOnline && payload.profile.verification_status !== 'approved')) {
    throw new RiderAccessError('LocalEats Rider API did not confirm availability.', null, 'INVALID_RESPONSE');
  }
  return payload.profile;
};

export const getRiderConnections = async (): Promise<RiderShopConnection[]> => {
  const payload = await request('/connections', 'GET');
  if (!Array.isArray(payload.connections) || !payload.connections.every(isConnection)) {
    throw new RiderAccessError('LocalEats Rider API returned invalid shop connections.', null, 'INVALID_RESPONSE');
  }
  return payload.connections;
};

export const requestRiderConnection = async (connectionCode: string): Promise<RiderShopConnection> => {
  const normalizedConnectionCode = normalizeRiderPairingCode(connectionCode);
  if (!normalizedConnectionCode) {
    throw new RiderAccessError('Enter the 6-digit code from the merchant.', 422, 'INVALID_CONNECTION_CODE');
  }
  const payload = await request('/connections/request', 'POST', { connection_code: normalizedConnectionCode });
  if (!isConnection(payload.connection)) {
    throw new RiderAccessError('LocalEats Rider API did not confirm the connection request.', null, 'INVALID_RESPONSE');
  }
  return payload.connection;
};
