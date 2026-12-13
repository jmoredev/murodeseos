-- T8g (L76) — dos llamadas simultáneas a `private.generate_birthday_reminders` del mismo
-- usuario dejan de escribir el mismo aviso dos veces.
--
-- Qué había: el generador de recordatorios (20260930160000, unidad A4) deduplica con un
-- anti-join `not exists (...)` sobre `public.notifications` y no hay índice único, así que
-- dos llamadas solapadas del mismo usuario insertan las dos si la segunda evaluó el
-- anti-join antes de que la primera confirmara. La app la llama una vez por montaje del
-- armazón, así que dos pantallas a la vez (dos pestañas, o dos proyectos de Playwright en
-- paralelo) bastan para duplicar la fila `birthday`/`name_day` con la misma
-- (user_id, actor_id, group_id, type, metadata->>'event_year'). Se vio como
-- `birthday-reminders` recibiendo 2 filas en vez de 1 en la corrida e2e en paralelo (L76).
--
-- Qué hace esta migración: la misma función, con un cerrojo de asesoramiento transaccional
-- por usuario tomado ANTES del `insert … select`:
--
--     perform pg_advisory_xact_lock(hashtextextended('birthday_reminders:' || v_caller::text, 0));
--
-- Las llamadas del mismo usuario se serializan: la segunda no empieza su `insert … select`
-- hasta que la primera confirma (o deshace) su transacción, y como su INSERT es una
-- sentencia nueva bajo READ COMMITTED, ve las filas ya confirmadas de la primera y el
-- anti-join la descarta. Usuarios distintos derivan claves distintas y siguen sin
-- esperarse entre sí. El cerrojo es de transacción, así que se suelta solo: no hay estado
-- que limpiar ni riesgo de dejarlo tomado si la llamada falla.
--
-- Lo que NO cambia: firma y valor de retorno (`void`), `security definer`,
-- `search_path = public`, permisos (`revoke`/`grant` idénticos), la guarda de sesión
-- (`auth.uid()` nulo no genera nada, service_role/anon no generan), la antelación
-- (`group_reminder_settings.lead_days`, 15 por defecto), la regla de fechas (próxima
-- ocurrencia con vuelta de año y 29-feb → 28-feb), el hito de `metadata.event_year` y la
-- puerta única de preferencias (`tr_enforce_notification_preference`, que sigue
-- descartando en silencio lo desactivado).
--
-- Y no se toca ningún dato guardado: sin índice único parcial y sin borrar duplicados ya
-- escritos (L70: nada sale de la base local; reescribir avisos existentes queda fuera de
-- esta tarea). Lo que había duplicado antes de esta migración sigue ahí; lo que evita esta
-- migración es que se siga duplicando.
create or replace function private.generate_birthday_reminders()
 returns void
 language plpgsql
 security definer
 set search_path = public
as $$
declare
  v_caller uuid := (select auth.uid());
  v_today date := (now() at time zone 'utc')::date;
begin
  if v_caller is null then
    return;
  end if;

  -- Cerrojo por usuario (T8g): dos llamadas solapadas del mismo usuario se serializan
  -- aquí, antes de mirar `notifications`. La segunda, al entrar en su INSERT, ve lo que
  -- confirmó la primera y el anti-join de abajo lo descarta.
  perform pg_advisory_xact_lock(
    hashtextextended('birthday_reminders:' || v_caller::text, 0)
  );

  insert into public.notifications (user_id, actor_id, group_id, wish_id, type, metadata)
  select
    v_caller,
    ev.honoree_id,
    ev.group_id,
    null::uuid,
    ev.event_type,
    jsonb_build_object(
      'event_year', to_char(ev.event_date, 'YYYY'),
      'event_date', ev.event_date::text,
      'honoree_id', ev.honoree_id,
      'honoree_display_name', coalesce(p.display_name, p.full_name, p.username)
    )
  from (
    select
      o.group_id,
      o.honoree_id,
      o.event_type,
      case
        when nx.occ_this_year >= v_today then nx.occ_this_year
        else nx.occ_next_year
      end as event_date,
      o.lead_days
    from (
      select
        b.group_id,
        b.honoree_id,
        b.event_type,
        b.origin_date,
        coalesce(s.lead_days, 15) as lead_days,
        date_part('year', v_today)::int as caller_year
      from (
        select
          mine.group_id,
          other.user_id as honoree_id,
          'birthday'::text as event_type,
          p.birth_date as origin_date
        from public.group_members as mine
        join public.group_members as other
          on other.group_id = mine.group_id
         and other.user_id <> mine.user_id
        join public.profiles as p
          on p.id = other.user_id
        where mine.user_id = v_caller
          and p.birth_date is not null
        union all
        select
          mine.group_id,
          other.user_id,
          'name_day'::text,
          p.name_day
        from public.group_members as mine
        join public.group_members as other
          on other.group_id = mine.group_id
         and other.user_id <> mine.user_id
        join public.profiles as p
          on p.id = other.user_id
        where mine.user_id = v_caller
          and p.name_day is not null
      ) as b
      left join public.group_reminder_settings as s
        on s.user_id = v_caller
       and s.group_id = b.group_id
    ) as o
    join lateral (
      select
        -- Next occurrence of the event's month+day: first within the caller's
        -- current year, else the following one (year wrap). Feb 29 maps to
        -- Feb 28 in non-leap years.
        case
          when extract(month from o.origin_date) = 2
               and extract(day from o.origin_date) = 29
               and not ((o.caller_year % 4 = 0 and o.caller_year % 100 <> 0)
                        or o.caller_year % 400 = 0)
          then make_date(o.caller_year, 2, 28)
          else make_date(o.caller_year,
                         extract(month from o.origin_date)::int,
                         extract(day from o.origin_date)::int)
        end as occ_this_year,
        case
          when extract(month from o.origin_date) = 2
               and extract(day from o.origin_date) = 29
               and not (((o.caller_year + 1) % 4 = 0 and (o.caller_year + 1) % 100 <> 0)
                        or (o.caller_year + 1) % 400 = 0)
          then make_date(o.caller_year + 1, 2, 28)
          else make_date(o.caller_year + 1,
                         extract(month from o.origin_date)::int,
                         extract(day from o.origin_date)::int)
        end as occ_next_year
    ) as nx on true
  ) as ev
  join public.profiles as p
    on p.id = ev.honoree_id
  where ev.event_date >= v_today
    and ev.event_date <= v_today + ev.lead_days
    -- Dedupe: one notification per (recipient, honoree, group, type) per
    -- calendar year of the upcoming event. `metadata.event_year` is stamped
    -- by this same insert, so repeated calls never duplicate, including the
    -- Dec→Jan wrap. El anti-join basta porque las llamadas concurrentes del
    -- mismo usuario ya se serializaron arriba (T8g).
    and not exists (
      select 1
      from public.notifications as n
      where n.user_id = v_caller
        and n.actor_id = ev.honoree_id
        and n.group_id = ev.group_id
        and n.type = ev.event_type
        and n.metadata->>'event_year' = to_char(ev.event_date, 'YYYY')
    );
end;
$$;

-- Permisos: `create or replace` los conserva, pero se repiten igual que en 20260930160000
-- para que esta migración se lea sola.
revoke all on function private.generate_birthday_reminders() from public, anon;
grant usage on schema private to authenticated, service_role;
grant execute on function private.generate_birthday_reminders() to authenticated, service_role;
