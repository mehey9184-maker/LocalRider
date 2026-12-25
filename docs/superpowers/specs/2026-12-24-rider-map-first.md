# LocalRider map-first simplification (owner approved)
Approved 24 Dec 2026: three top-level destinations (Home, Orders, Profile), Available/Active/History inside Orders, simple map and subtle offline red/online green indicators. Distinguish device network loss from server-confirmed availability. No redesign of the delivery state machine, no database/API deployment, no production delivery activation. Keep the current review branch and Cloudflare preview alias. Map must not request tiles or GPS just to decorate an unavailable rider screen. Preserve genuine location, approved rider state, safe order recovery and all existing authentication boundaries.

## Reference mapping
- [Uber Driver](https://www.uber.com/za/en/drive/basics/how-to-take-trips/): a primary availability action and map, then the current assigned task. No brand assets copied.
- [Uber Base Web bottom navigation](https://github.com/uber/baseweb/tree/main/src/bottom-navigation) (MIT): labeled navigation and a distinct current item; build with existing React/CSS rather than installing Base/Styletron.
- [Fleetbase Navigator DriverOnlineToggle](https://github.com/fleetbase/navigator-app/blob/main/src/components/DriverOnlineToggle.tsx) (AGPL-3.0): inspect the async pending control pattern; implement independently in LocalRider, not copy AGPL source.
- [Traccar MapView](https://github.com/traccar/traccar-web/blob/master/src/map/core/MapView.jsx) (Apache-2.0): central map lifecycle, compact attribution/navigation controls. Preserve existing MapLibre and only mount one visible home map when usable. No new tracking server, provider or library.
- [MapLibre](https://github.com/maplibre/maplibre-gl-js) (BSD-3-Clause): maintain map attribution and native constraints.

## Acceptance
Approved disconnected, pending, offline, checking, online states, exact three primary destinations, three order sections, active order reachable, verified completion preserved, no local credit or fabricated location, no provider calls in fixtures. 320/390/1440 viewport; pending toggle cannot double submit. SQL files and production flags unchanged.
