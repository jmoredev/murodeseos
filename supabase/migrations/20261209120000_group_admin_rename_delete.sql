-- T7c — Renombrar y eliminar un grupo es cosa de cualquier admin (S18).
--
-- Decisión del propietario: «Cualquier admin, con migración (Recomendado)». Hasta
-- aquí la RLS de `public.groups` sólo dejaba actualizar y eliminar al creador
-- (`groups.creator_id`, políticas «Solo el creador puede actualizar el grupo» y
-- «Solo el creador puede eliminar el grupo» de `20260102122206`), mientras la
-- interfaz decide por `group_members.role = 'admin'`. Con esta migración las dos
-- políticas admiten al creador (como hasta ahora) **o** a un miembro del grupo con
-- papel `admin`.
--
-- Nada más cambia aquí:
--   * INSERT y SELECT de `groups` siguen con sus políticas de siempre.
--   * Quién sale de un grupo y quién actualiza el resto de su propia membresía
--     siguen exactamente igual. Lo que sí se cierra en `group_members`, porque sin
--     ello estos permisos no valdrían nada, es el papel: nadie puede cambiarlo con
--     un UPDATE ni entrar como admin en un grupo que no creó (ver el disparador y
--     la política de INSERT del final).
--   * `groups.creator_id` no se puede cambiar (ver el disparador del final).
--
-- `private.is_group_admin` es SECURITY DEFINER con `search_path` fijo porque una
-- política de `groups` no puede leer `group_members` directamente: sería recursión
-- de RLS (la política de `group_members` se apoya en `get_user_group_ids`, que
-- también lee `group_members`). Es el mismo patrón de
-- `20260513185000_get_user_group_ids_private_schema.sql`: la función vive en
-- `private`, que PostgREST no expone, y sólo se le da EXECUTE a `authenticated`
-- (y a `service_role`, que además se salta la RLS).
--
-- Reejecutable: `create or replace` para la función y `drop policy if exists`
-- antes de cada `create policy`, como el resto del repositorio.

create schema if not exists private;

create or replace function private.is_group_admin(p_group_id text, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members as gm
    where gm.group_id = p_group_id
      and gm.user_id = p_user_id
      and gm.role = 'admin'
  );
$$;

revoke all on function private.is_group_admin(text, uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_group_admin(text, uuid) to authenticated;
grant usage on schema private to service_role;
grant execute on function private.is_group_admin(text, uuid) to service_role;

-- Mismo patrón para el alta de un grupo: `createGroup` inserta al creador con
-- `role = 'admin'`, y nadie más puede entrar como admin (ver la política de INSERT
-- del final).
create or replace function private.is_group_creator(p_group_id text, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.groups as g
    where g.id = p_group_id
      and g.creator_id = p_user_id
  );
$$;

revoke all on function private.is_group_creator(text, uuid) from public;
grant execute on function private.is_group_creator(text, uuid) to authenticated;
grant execute on function private.is_group_creator(text, uuid) to service_role;

-- `creator_id` no se puede cambiar: hoy tampoco se podía (la política de UPDATE
-- sólo tenía USING, y PostgreSQL lo usa también como WITH CHECK del `new` row, que
-- exigía `creator_id = auth.uid()`), pero al abrir el UPDATE a los admins ese
-- WITH CHECK ya no basta para un admin: podría ponerse a sí mismo como creador y
-- quedarse el grupo. Un disparador lo fija para todos y conserva la paridad.
--
-- Por qué no se limita a `name`/`icon` por columna: la RLS es de fila, no de
-- columna, y un GRANT por columna es por rol, no por fila, así que no puede decir
-- «el creador sí, el admin no». Lo que sí es comprobable por fila es la identidad
-- del creador, y es lo único que la interfaz no necesita cambiar nunca (sólo
-- escribe `name`).
create or replace function private.prevent_group_creator_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.creator_id is distinct from old.creator_id then
    raise exception 'El creador de un grupo no se puede cambiar'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.prevent_group_creator_change() from public;

drop trigger if exists groups_prevent_creator_change on public.groups;

create trigger groups_prevent_creator_change
  before update of creator_id on public.groups
  for each row
  execute function private.prevent_group_creator_change();

-- La identidad de una membresía (y su papel) no se cambia desde la API. La
-- política de UPDATE de `group_members` («Los usuarios pueden actualizar su propia
-- membresía») sólo mira `user_id`, y PostgreSQL usa ese USING también como WITH
-- CHECK del new row, así que de las tres columnas que identifican una membresía:
--
--   * `user_id` = otra persona: ya lo rechaza la RLS (el new row deja de cumplir el
--     USING de la política de UPDATE), con un mensaje genérico;
--   * `group_id` = el de otro grupo: ya lo rechaza la RLS por otra vía — el new row
--     tiene que seguir pasando la política de SELECT de `group_members`, y un grupo
--     del que no eres miembro no pasa—, pero depende de cómo esté escrita esa
--     política: si algún día se abre, la fila se mueve (comprobado en local con la
--     política de SELECT permisiva, y entonces un admin de su propio grupo se
--     convertiría en admin del grupo de otra persona);
--   * `role = 'admin'`: **sí pasaba**, y con las políticas de arriba un miembro se
--     quedaba el grupo. Es el agujero de verdad.
--
-- La guarda cierra las tres a la vez, con mensaje propio en cada una, para que
-- `group_id`/`user_id` no dependan de la política de SELECT y para que el rechazo
-- diga qué se intentó. Nadie en la app escribe esas columnas en un UPDATE de
-- `group_members` (sólo `createGroup` y `joinGroup` insertan, y
-- `removeMemberFromGroup` borra), así que se cierra para los roles con sesión de
-- usuario y se deja igual para `service_role` y `postgres` (semillas, e2e, cambios
-- a mano por SQL y una futura función SECURITY DEFINER). El resto de columnas de la
-- propia membresía (`group_alias`) se siguen escribiendo como hoy, y salir del grupo
-- no cambia: la política no se toca, la guarda es el disparador. Se mira
-- `current_user`, que es el rol con el que corre la sentencia —PostgREST hace `set
-- role` por petición— y no las claims del JWT, que cualquier sesión puede fijar por
-- su cuenta.
create or replace function private.prevent_group_member_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Nada de lo guardado cambia: cualquier otro UPDATE de la propia fila pasa.
  if new.role is not distinct from old.role
     and new.group_id is not distinct from old.group_id
     and new.user_id is not distinct from old.user_id then
    return new;
  end if;

  if current_user in ('service_role', 'postgres', 'supabase_admin') then
    return new;
  end if;

  if new.group_id is distinct from old.group_id then
    raise exception 'Una membresía no se puede mover a otro grupo'
      using errcode = '42501';
  end if;

  if new.user_id is distinct from old.user_id then
    raise exception 'Una membresía no se puede cambiar de persona'
      using errcode = '42501';
  end if;

  raise exception 'El papel de un miembro no se puede cambiar'
    using errcode = '42501';
end;
$$;

revoke all on function private.prevent_group_member_change() from public;

-- La guarda anterior (sólo el papel) queda retirada en la misma migración.
drop trigger if exists group_members_prevent_role_change on public.group_members;
drop trigger if exists group_members_prevent_change on public.group_members;
drop function if exists private.prevent_group_member_role_change();

create trigger group_members_prevent_change
  before update of role, group_id, user_id on public.group_members
  for each row
  execute function private.prevent_group_member_change();

-- Las dos políticas nuevas. Van a `authenticated`, no a `public`: `anon` nunca
-- podía pasar (`auth.uid()` es null) y así no se evalúa una función de `private`
-- para un rol sin permiso sobre ese esquema. El resultado para `anon` es el mismo
-- de siempre: cero filas.
drop policy if exists "Solo el creador puede actualizar el grupo" on public.groups;
drop policy if exists "El creador o un admin puede actualizar el grupo" on public.groups;

create policy "El creador o un admin puede actualizar el grupo"
  on public.groups
  as permissive
  for update
  to authenticated
  using (
    creator_id = (select auth.uid())
    or private.is_group_admin(id, (select auth.uid()))
  )
  with check (
    creator_id = (select auth.uid())
    or private.is_group_admin(id, (select auth.uid()))
  );

drop policy if exists "Solo el creador puede eliminar el grupo" on public.groups;
drop policy if exists "El creador o un admin puede eliminar el grupo" on public.groups;

create policy "El creador o un admin puede eliminar el grupo"
  on public.groups
  as permissive
  for delete
  to authenticated
  using (
    creator_id = (select auth.uid())
    or private.is_group_admin(id, (select auth.uid()))
  );

-- Y el alta en un grupo es como miembro: sólo el creador del grupo puede entrar
-- con `role = 'admin'` (es lo que hace `createGroup` justo después de crear la
-- fila). Sin esto bastaba con llamar a `joinGroup` con `role: 'admin'` a mano para
-- ser admin del grupo de otra persona. `joinGroup` ya manda `'member'`; el papel
-- nulo, que hoy el CHECK de la columna deja pasar, cuenta como miembro.
drop policy if exists "Los usuarios pueden unirse a grupos" on public.group_members;
drop policy if exists "Los usuarios se unen como miembros o como creadores" on public.group_members;

create policy "Los usuarios se unen como miembros o como creadores"
  on public.group_members
  as permissive
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      coalesce(role, 'member') = 'member'
      or private.is_group_creator(group_id, (select auth.uid()))
    )
  );
