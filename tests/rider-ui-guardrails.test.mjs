import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const dashboard = read('src/components/Dashboard.tsx');
const onboarding = read('src/components/ProfileOnboarding.tsx');
const tour = read('src/components/RiderInteractiveTour.tsx');
const sos = read('src/components/SOSButton.tsx');
const styles = read('src/index.css');
const skeleton = read('src/components/ShimmerSkeleton.tsx');

test('dashboard does not claim unconfirmed payment, ratings or rewards', () => {
  assert.doesNotMatch(dashboard, /Direct Payout Ready|Speed rating 100%|Deposit success|setCashOnHand\(0\)|for \+50 Pts/);
  assert.match(dashboard, /Recorded locally/);
  assert.match(dashboard, /Cash deposits must be confirmed separately/);
});
test('dashboard availability stays gated and the history control is accessible', () => {
  assert.match(dashboard, /disabled=\{!canToggleRiderAvailability/);
  assert.match(dashboard, /aria-expanded=\{isStatsVisible\}/);
  assert.match(dashboard, /aria-controls="dash-stats-panel"/);
});
test('onboarding is skippable and does not claim a simulator, live dispatch or automatic state replay', () => {
  assert.match(onboarding, /Skip tour/);
  assert.match(onboarding, /role="progressbar"/);
  assert.doesNotMatch(onboarding, /AUTONOMOUS_SIMULATOR|automatically flushes logged waypoints and state|hands-free commands when driving|yield multipliers/);
});
test('tour does not promise priority dispatch or repeatedly poll for missing targets', () => {
  assert.doesNotMatch(tour, /priority order dispatches|setTimeout\(updateTargetCoords, 150\)/);
});
test('SOS says share, never confirms a broadcast and stops a cancelled hold', () => {
  assert.doesNotMatch(sos, /SOS Signal Broadcasted/);
  assert.match(sos, /onPointerCancel=\{endHold\}/);
  assert.match(sos, /onKeyDown=/);
  assert.match(sos, /Share emergency message/);
});
test('skeleton grids use real CSS display and placeholders fit narrow screens', () => {
  assert.doesNotMatch(skeleton, /network-cols-/);
  assert.match(skeleton, /grid grid-cols-3/);
  assert.match(skeleton, /min-w-0/);
});
test('reduced motion disables repeated shimmer and restores visible keyboard focus', () => {
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /:focus-visible/);
});

test('status badge exposes complete human-readable delivery states', () => {
  const badge = read('src/components/StatusBadge.tsx');
  assert.match(badge, /finding_rider:\s*'Finding rider'/);
  assert.match(badge, /rider_assigned:\s*'Rider assigned'/);
  assert.match(badge, /picked_up:\s*'Picked up'/);
  assert.doesNotMatch(badge, /replace\('_', ' '\)/);
});
test('numeric activity shows the actual value instead of replaying from zero', () => {
  const counter = read('src/components/AnimatedCounter.tsx');
  assert.doesNotMatch(counter, /useState\(0\)|requestAnimationFrame|startValue = 0/);
  assert.match(counter, /value\.toFixed\(2\)/);
});
test('dashboard does not read or write unscoped route history', () => {
  assert.doesNotMatch(dashboard, /localeats_recent_routes|localeats_pending_route|localeats_pause_recording/);
  assert.match(dashboard, /Route history is not stored on this device/);
});
