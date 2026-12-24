export type RiderConsoleState = 'offline' | 'online' | 'disconnected' | 'checking' | 'approval' | 'updating';
type StateInput = { networkConnected: boolean; profileConfirmed: boolean; verification: string; isOnline: boolean; updating: boolean };

export function getRiderConsoleState(input: StateInput): RiderConsoleState {
  if (!input.networkConnected) return 'disconnected';
  if (input.updating) return 'updating';
  if (!input.profileConfirmed) return 'checking';
  if (input.verification !== 'approved') return 'approval';
  return input.isOnline ? 'online' : 'offline';
}

export function getRiderPrimaryView(view: string): 'dash' | 'feed' | 'hub' {
  if (['feed','move','log','tracking'].includes(view)) return 'feed';
  return view === 'hub' || view === 'pair' ? 'hub' : 'dash';
}

export function canShowRiderHomeMap(state: RiderConsoleState, lat: unknown, lng: unknown): boolean {
  return state === 'online' && typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat)<=90 && Math.abs(lng)<=180;
}

export const RIDER_STATE_COPY: Record<RiderConsoleState, {title:string; detail:string; tone:'red'|'green'|'amber'}> = {
  offline: {title:'Offline',detail:'Not taking orders',tone:'red'},
  online: {title:'Online',detail:'Availability confirmed',tone:'green'},
  disconnected: {title:'No internet connection',detail:'New orders and changes cannot be confirmed',tone:'red'},
  checking: {title:'Checking availability',detail:'Waiting for LocalEats to confirm your status',tone:'amber'},
  approval: {title:'Approval required',detail:'Not taking orders',tone:'amber'},
  updating: {title:'Updating availability',detail:'Waiting for confirmation',tone:'amber'},
};

/** UI projection only; this never changes delivery authority or availability. */
export function getRiderActivePresentation(view: string, activeCount: number) {
  const hasActive = activeCount > 0;
  const fullMap = hasActive && view === 'move';
  const inOrderList = view === 'feed' || view === 'log';
  return { fullMap, cornerCue: hasActive && !fullMap && !inOrderList, tabCue: hasActive && inOrderList };
}
