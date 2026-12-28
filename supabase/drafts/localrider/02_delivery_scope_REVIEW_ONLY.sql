-- REVIEW ONLY: isolated reproduction of archived delivery RPCs with pickup scope guards.
-- NOT a migration; production definitions and schema must be independently compared before
-- a separately authorized new migration is created. No live service was queried.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $review$
BEGIN
  IF current_setting('localeats.localrider_disposable_review', true) IS DISTINCT FROM 'true'
     OR current_setting('localeats.localrider_review_database', true) IS DISTINCT FROM current_database() THEN
    RAISE EXCEPTION 'LOCALRIDER_DISPOSABLE_REVIEW_REQUIRED';
  END IF;
END
$review$;

create or replace function public.claim_delivery_order(
  p_order_id uuid,
  p_firebase_uid text
)
returns setof public.orders
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_rider public.rider_profiles%rowtype;
  v_order public.orders%rowtype;
begin
  select * into v_rider
  from public.rider_profiles
  where firebase_uid = p_firebase_uid
    and is_online is true
    and verification_status = 'approved'
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'Rider is not approved and online';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Order not found';
  end if;

  if v_order.delivery_type is distinct from 'delivery' or v_order.delivery_status <> 'finding_rider' or v_order.rider_id is not null then
    raise exception using errcode = '40001', message = 'Order is no longer available';
  end if;

  perform 1
  from public.rider_connections
  where shop_id = v_order.shop_id
    and rider_id = v_rider.id
    and status = 'approved'
    and (expires_at is null or expires_at > now())
  for share;

  if not found then
    raise exception using errcode = '42501', message = 'Rider is not approved for this shop';
  end if;

  return query
  update public.orders
  set rider_id = v_rider.id,
      delivery_status = 'rider_assigned',
      updated_at = now()
  where id = p_order_id
    and rider_id is null
    and delivery_type = 'delivery'
    and delivery_status = 'finding_rider'
  returning *;

  if not found then
    raise exception using errcode = '40001', message = 'Order was claimed by another rider';
  end if;
end;
$$;

create or replace function public.complete_delivery_order(
  p_order_id uuid,
  p_firebase_uid text,
  p_delivery_proof_kind text,
  p_delivery_proof_hash text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_rider public.rider_profiles%rowtype;
  v_order public.orders%rowtype;
  v_now timestamptz := statement_timestamp();
  v_failed_attempts integer;
  v_locked_until timestamptz;
  v_retry_after integer;
begin
  select * into v_rider
  from public.rider_profiles
  where firebase_uid = p_firebase_uid
    and verification_status = 'approved'
  for update;

  if not found then
    return jsonb_build_object(
      'success', false,
      'error_code', 'RIDER_NOT_APPROVED',
      'replayed', false
    );
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    return jsonb_build_object(
      'success', false,
      'error_code', 'ORDER_NOT_FOUND',
      'replayed', false
    );
  end if;

  if v_order.delivery_type is distinct from 'delivery' then
    return jsonb_build_object('success', false, 'error_code', 'INVALID_ORDER_STATE', 'replayed', false);
  end if;

  if v_order.rider_id is distinct from v_rider.id then
    return jsonb_build_object(
      'success', false,
      'error_code', 'RIDER_NOT_ASSIGNED',
      'replayed', false
    );
  end if;

  if v_order.delivery_status = 'delivered' then
    return jsonb_build_object(
      'success', true,
      'order', to_jsonb(v_order),
      'replayed', true
    );
  end if;

  if v_order.delivery_status <> 'delivering' then
    return jsonb_build_object(
      'success', false,
      'error_code', 'INVALID_ORDER_STATE',
      'replayed', false
    );
  end if;

  if p_delivery_proof_kind = 'pin' then
    if v_order.delivery_pin_locked_until is not null
       and v_order.delivery_pin_locked_until > v_now then
      v_retry_after := greatest(
        1,
        ceil(extract(epoch from (v_order.delivery_pin_locked_until - v_now)))::integer
      );
      return jsonb_build_object(
        'success', false,
        'error_code', 'PIN_LOCKED',
        'retry_after', v_retry_after,
        'replayed', false
      );
    end if;

    if p_delivery_proof_hash is null
       or v_order.delivery_pin_hash is null
       or p_delivery_proof_hash <> v_order.delivery_pin_hash then
      v_failed_attempts := case
        when v_order.delivery_pin_locked_until is not null
          and v_order.delivery_pin_locked_until <= v_now
          then 1
        else least(coalesce(v_order.delivery_pin_failed_attempts, 0) + 1, 5)
      end;
      v_locked_until := case
        when v_failed_attempts >= 5 then v_now + interval '15 minutes'
        else null
      end;

      update public.orders
      set delivery_pin_failed_attempts = v_failed_attempts,
          delivery_pin_locked_until = v_locked_until,
          updated_at = v_now
      where id = p_order_id;

      if v_locked_until is not null then
        return jsonb_build_object(
          'success', false,
          'error_code', 'PIN_LOCKED',
          'retry_after', 900,
          'replayed', false
        );
      end if;

      return jsonb_build_object(
        'success', false,
        'error_code', 'INVALID_DELIVERY_PROOF',
        'replayed', false
      );
    end if;
  elsif p_delivery_proof_kind = 'qr' then
    if p_delivery_proof_hash is null
       or v_order.delivery_qr_hash is null
       or p_delivery_proof_hash <> v_order.delivery_qr_hash then
      return jsonb_build_object(
        'success', false,
        'error_code', 'INVALID_DELIVERY_PROOF',
        'replayed', false
      );
    end if;
  else
    return jsonb_build_object(
      'success', false,
      'error_code', 'INVALID_DELIVERY_PROOF_KIND',
      'replayed', false
    );
  end if;

  update public.orders
  set status = 'delivered',
      delivery_status = 'delivered',
      delivery_pin_hash = null,
      delivery_qr_hash = null,
      delivery_pin_failed_attempts = 0,
      delivery_pin_locked_until = null,
      updated_at = v_now
  where id = p_order_id
  returning * into v_order;

  update public.rider_profiles
  set total_deliveries = coalesce(total_deliveries, 0) + 1,
      updated_at = v_now
  where id = v_rider.id;

  return jsonb_build_object(
    'success', true,
    'order', to_jsonb(v_order),
    'replayed', false
  );
end;
$$;

-- Advance only while the same locked rider is approved; do not split the eligibility
-- read and state update across separate HTTP/database transactions.
create or replace function public.advance_rider_delivery_order(
  p_order_id uuid,
  p_firebase_uid text,
  p_expected_status text,
  p_target_status text
)
returns setof public.orders
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_rider public.rider_profiles%rowtype;
begin
  if (p_expected_status, p_target_status) not in (('rider_assigned','picked_up'),('picked_up','delivering'))
     or p_expected_status is null or p_target_status is null then
    raise exception using errcode = '22023', message = 'Invalid delivery transition';
  end if;
  select * into v_rider from public.rider_profiles
    where firebase_uid = p_firebase_uid and verification_status = 'approved'
    for update;
  if not found then
    raise exception using errcode = '42501', message = 'Rider is not approved';
  end if;
  return query update public.orders
    set delivery_status = p_target_status, updated_at = now()
    where id = p_order_id and rider_id = v_rider.id
      and delivery_type = 'delivery' and delivery_status = p_expected_status
    returning *;
end;
$$;
revoke all on function public.advance_rider_delivery_order(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.advance_rider_delivery_order(uuid,text,text,text) to service_role;

revoke all on function public.claim_delivery_order(uuid, text)
  from public, anon, authenticated;
grant execute on function public.claim_delivery_order(uuid, text)
  to service_role;

revoke all on function public.complete_delivery_order(uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.complete_delivery_order(uuid, text, text, text)
  to service_role;

COMMIT;
