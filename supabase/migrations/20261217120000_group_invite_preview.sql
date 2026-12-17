-- T10b1 · S26 — Vista previa de una invitación antes del acceso: sólo el nombre del grupo y
-- el nombre de quien invita si sigue siendo miembro actual del grupo.
--
-- `public.get_group_invite_preview(p_code, p_inviter)` vive en `public` para que PostgREST la
-- exponga como RPC. Devuelve como mucho una fila con dos columnas:
--   * `group_name`: el nombre del grupo cuyo `id` coincide con el código;
--   * `inviter_name`: el `display_name` de `p_inviter` sólo si hoy tiene fila en
--     `group_members` para ese grupo; si `p_inviter` es nulo, no es miembro o salió, es nulo.
-- No devuelve ids, ni conteos, ni correos, ni avatares, ni al creador del grupo. Un código
-- desconocido (o nulo) devuelve cero filas, no un error.
--
-- El código se normaliza **igual que `joinGroup` en `lib/group-utils.ts`**: quita espacios al
-- principio y al final (`trim()`) y pasa a mayúsculas (`toUpperCase()`); el código es
-- `groups.id` (seis caracteres de `SAFE_CHARS`, siempre en mayúsculas). Aquí se hace con
-- `btrim` (incluye los espacios en blanco habituales de JavaScript) y `upper`.
--
-- Es `SECURITY DEFINER` porque `anon` no puede leer `groups` ni `group_members` (su RLS exige
-- `auth.uid()` y no tiene acceso directo), y es la única forma de enseñar el nombre del grupo
-- antes del acceso. La función sólo expone esos dos nombres: el resto de columnas de `groups`,
-- `group_members` y `profiles` quedan fuera. `STABLE` y `search_path = ''` con todos los nombres
-- cualificados, como el resto de funciones de la casa. Nota de enumeración: el código es el
-- `id` del grupo (31^6 combinaciones con `SAFE_CHARS`), de modo que quien adivine o consiga un
-- código puede ver el nombre del grupo y el de su invitador; es la exposición aceptada en S26.
--
-- Permisos: `EXECUTE` sólo para `anon` y `authenticated`; se revoca de `PUBLIC`, `anon`,
-- `authenticated` y `service_role` antes de concederlo (los privilegios por defecto de las
-- funciones de `public` lo darían también a `service_role`).
--
-- Reejecutable: `create or replace` y los mismos GRANT.

create or replace function public.get_group_invite_preview(
  p_code text,
  p_inviter uuid default null
)
returns table (group_name text, inviter_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    g.name as group_name,
    case when gm.user_id is not null then p.display_name else null end as inviter_name
  from public.groups as g
  left join public.group_members as gm
    on gm.group_id = g.id
   and gm.user_id = p_inviter
  left join public.profiles as p
    on p.id = gm.user_id
  where g.id = pg_catalog.upper(pg_catalog.btrim(p_code, E' \t\r\n\f\v'))
  limit 1;
$$;

revoke all on function public.get_group_invite_preview(text, uuid)
  from public, anon, authenticated, service_role;

grant execute on function public.get_group_invite_preview(text, uuid)
  to anon, authenticated;
