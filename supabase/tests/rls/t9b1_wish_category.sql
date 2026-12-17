-- T9b1 · S23/S24/S25 — Categoría del deseo: columna, CHECK, defecto, relleno por título y permisos.
--
-- Qué fija esta prueba (resultado observable en `public.wishlist_items` y en
-- `private.guess_wish_category`):
--   A) La columna nace `not null default 'other'`: un deseo sin categoría es «Otro regalo», una
--      categoría nula se rechaza, un valor fuera de las 12 claves lo rechaza el CHECK y las 12 claves
--      entran.
--   B) El relleno de la migración (la misma `update` que corre ella) adivina por el título con los
--      ejemplos que también fija `__tests__/wishlist/category.test.ts`: «Auriculares» → tech,
--      «Zapatillas» → shoes, «Entradas» → music, «Jerséis» → clothes, «Cafetera Moka» → home,
--      «Juego de mesa» → games, «Un deseo raro» → other. No toca ninguna otra columna del deseo y no
--      emite avisos. Se cuentan las filas escritas: las que ya adivinan «other» no se escriben (A2).
--   C) Volver a correr el fichero no cambia **ninguna** fila (R3-001, R4-001): la columna, el CHECK, el
--      comentario y el relleno viven dentro del `if not exists` que mira si la columna está, así que la
--      segunda ejecución no entra. Se prueba con un deseo cuyo título adivina «Calzado» y que su dueña
--      ha dejado a mano en «Otro regalo»: después de repetir el bloque sigue en «other», y la tabla
--      entera —fila a fila— es la misma antes y después.
--   D) La categoría sigue la visibilidad de su fila: quien comparte grupo la lee, quien no lo
--      comparte no ve el deseo (ni su categoría).
--   E) Sólo el dueño escribe la categoría: el intento de un tercero no cambia nada (PRESERVE de la
--      política UPDATE «Propietarios pueden actualizar sus deseos») y el dueño sí puede cambiarla.
--   F) `private.guess_wish_category` es `immutable`, no es `security definer` y no la puede ejecutar
--      `authenticated` ni `anon`; sus ejemplos coinciden con los del cliente, también con un título en
--      NFD y con mayúsculas acentuadas bajo `collate "C"` (R4-002, A3).
-- Uso: `pnpm test:rls` (o docker exec -i supabase_db_murodeseos psql ... < este fichero).
-- Todo ocurre en una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
 ('e9b10000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9b1-duena@example.test',now(),now()),
 ('e9b10000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9b1-grupo@example.test',now(),now()),
 ('e9b10000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','t9b1-ajena@example.test',now(),now());
insert into public.profiles (id, display_name) values
 ('e9b10000-0000-4000-8000-000000000001','Duena T9B1'),
 ('e9b10000-0000-4000-8000-000000000002','Grupo T9B1'),
 ('e9b10000-0000-4000-8000-000000000003','Ajena T9B1')
on conflict (id) do update set display_name = excluded.display_name;
insert into public.groups (id, name, icon, creator_id) values
 ('T9B1','Grupo T9B1','G','e9b10000-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
 ('T9B1','e9b10000-0000-4000-8000-000000000001','admin'),
 ('T9B1','e9b10000-0000-4000-8000-000000000002','member');

-- A: el defecto, el CHECK y las 12 claves. Ninguna fila del fixture dice su categoría.
insert into public.wishlist_items (id, user_id, title, priority, price_numeric, excluded_group_ids) values
 ('e9b10000-aaaa-4000-8000-000000000001','e9b10000-0000-4000-8000-000000000001','Auriculares', 'high', 42, '{}'),
 ('e9b10000-aaaa-4000-8000-000000000002','e9b10000-0000-4000-8000-000000000001','Zapatillas', 'medium', 10, '{}'),
 ('e9b10000-aaaa-4000-8000-000000000003','e9b10000-0000-4000-8000-000000000001','Entradas', 'low', 20, '{}'),
 ('e9b10000-aaaa-4000-8000-000000000004','e9b10000-0000-4000-8000-000000000001','Jerséis', 'medium', 30, '{}'),
 ('e9b10000-aaaa-4000-8000-000000000005','e9b10000-0000-4000-8000-000000000001','Cafetera Moka', 'medium', 25, '{}'),
 ('e9b10000-aaaa-4000-8000-000000000006','e9b10000-0000-4000-8000-000000000001','Un deseo raro', 'medium', 5, '{}'),
 ('e9b10000-aaaa-4000-8000-000000000007','e9b10000-0000-4000-8000-000000000001','Juego de mesa', 'medium', 35, '{}');

do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items
   where id::text like 'e9b10000-aaaa-4000-8000-0000000%' and category = 'other';
  if n <> 7 then raise exception 'A: el defecto no es «other» (filas=%)', n; end if;

  -- Nula, nunca.
  begin
    insert into public.wishlist_items (id, user_id, title, category)
    values ('e9b10000-aaaa-4000-8000-0000000000f1','e9b10000-0000-4000-8000-000000000001','Nula T9B1', null);
    raise exception 'A: la columna aceptó una categoría nula';
  exception when not_null_violation then
    null;
  end;

  -- Una clave fuera de las 12, tampoco.
  begin
    insert into public.wishlist_items (id, user_id, title, category)
    values ('e9b10000-aaaa-4000-8000-0000000000f2','e9b10000-0000-4000-8000-000000000001','Inventada T9B1','inventada');
    raise exception 'A: el CHECK aceptó una clave desconocida';
  exception when check_violation then
    null;
  end;

  -- Las 12 claves sí entran, una cada una.
  insert into public.wishlist_items (id, user_id, title, category)
  select ('e9b10000-aaaa-4000-8000-0000000001' || lpad(k::text, 2, '0'))::uuid,
         'e9b10000-0000-4000-8000-000000000001',
         'Clave ' || key,
         key
  from unnest(array['tech','music','experiences','home','food','sport','books','clothes','shoes','games','beauty','other'])
    with ordinality as t(key, k);

  select count(*) into n from public.wishlist_items
   where id::text like 'e9b10000-aaaa-4000-8000-0000000001%';
  if n <> 12 then raise exception 'A: no entraron las 12 claves (filas=%)', n; end if;
  raise notice 'ok A la columna es not null, con other por defecto y un CHECK de las 12 claves';
end $$;

-- B: el relleno adivina por el título con la misma `update` de la migración (el fixture está en el
-- defecto, así que esto es exactamente lo que la migración hizo con los deseos que ya existían).
-- Se cuentan las filas escritas: «Un deseo raro» y «Clave other» ya adivinan «other» y no se tocan.
do $$
declare n int;
begin
  update public.wishlist_items
  set category = private.guess_wish_category(title)
  where category = 'other'
    and private.guess_wish_category(title) <> 'other';
  get diagnostics n = row_count;
  if n <> 6 then
    raise exception 'B/A2: el relleno escribió % filas y se esperaban 6 (las que adivinan «other» no se escriben)', n;
  end if;
  raise notice 'ok B/A2 el relleno escribió 6 filas y no tocó las que adivinan «other»';
end $$;

do $$
declare
  n int;
  v_category text;
  r record;
begin
  for r in
    select * from (values
      ('e9b10000-aaaa-4000-8000-000000000001'::uuid, 'tech'),
      ('e9b10000-aaaa-4000-8000-000000000002'::uuid, 'shoes'),
      ('e9b10000-aaaa-4000-8000-000000000003'::uuid, 'music'),
      ('e9b10000-aaaa-4000-8000-000000000004'::uuid, 'clothes'),
      ('e9b10000-aaaa-4000-8000-000000000005'::uuid, 'home'),
      ('e9b10000-aaaa-4000-8000-000000000006'::uuid, 'other'),
      ('e9b10000-aaaa-4000-8000-000000000007'::uuid, 'games')
    ) as t(id, expected)
  loop
    select category into v_category from public.wishlist_items where id = r.id;
    if v_category is distinct from r.expected then
      raise exception 'B: el deseo % se rellenó como % y se esperaba %',
        r.id, coalesce(v_category, 'null'), r.expected;
    end if;
  end loop;

  -- Las filas «Clave …» llevan la clave escrita a mano en el título y en la columna: el relleno no
  -- las toca (sólo mira las que siguen en el defecto), así que cada una conserva la suya.
  select count(*) into n from public.wishlist_items
   where title like 'Clave %' and category = split_part(title, ' ', 2);
  if n <> 12 then raise exception 'B: el relleno cambió una clave escrita a mano (filas=%)', n; end if;

  -- El relleno no toca nada más: ni el título, ni el precio, ni la prioridad, ni Recibidos.
  select count(*) into n from public.wishlist_items
   where id = 'e9b10000-aaaa-4000-8000-000000000001'
     and title = 'Auriculares' and price_numeric = 42 and priority = 'high' and received_at is null;
  if n <> 1 then raise exception 'B: el relleno cambió otras columnas del deseo'; end if;

  -- Y no emite avisos: la categoría no es un acontecimiento para el grupo.
  select count(*) into n from public.notifications where user_id::text like 'e9b10000-%';
  if n <> 0 then raise exception 'B: el relleno emitió avisos (filas=%)', n; end if;
  raise notice 'ok B el relleno adivina por el título, no toca nada más y no avisa';
end $$;

-- F: la función es immutable, no es security definer y no la llama nadie desde la API.
do $$
declare n int;
begin
  select count(*) into n from pg_proc
   where proname = 'guess_wish_category'
     and pronamespace = 'private'::regnamespace
     and provolatile = 'i'
     and not prosecdef;
  if n <> 1 then raise exception 'F: private.guess_wish_category no es immutable (o es security definer)'; end if;

  if has_function_privilege('authenticated', 'private.guess_wish_category(text)', 'execute') then
    raise exception 'F: authenticated puede ejecutar private.guess_wish_category';
  end if;
  if has_function_privilege('anon', 'private.guess_wish_category(text)', 'execute') then
    raise exception 'F: anon puede ejecutar private.guess_wish_category';
  end if;

  -- Los mismos ejemplos que la prueba del cliente, para que las dos adivinanzas no se separen.
  if private.guess_wish_category('AURICULARES') <> 'tech' then
    raise exception 'F: «AURICULARES» no cae en tech';
  end if;
  if private.guess_wish_category('Zapatillas deportivas') <> 'sport' then
    raise exception 'F: el empate Calzado/Deporte no lo resuelve el orden de §9.1';
  end if;
  if private.guess_wish_category('Zapatillas y botas deportivas') <> 'shoes' then
    raise exception 'F: dos palabras de calzado no ganan a una de deporte';
  end if;
  if private.guess_wish_category('Café de especialidad') <> 'food' then
    raise exception 'F: «café» no cae en comida y bebida';
  end if;
  if private.guess_wish_category('JERSÉIS de lana') <> 'clothes' then
    raise exception 'F: la tilde y la mayúscula rompen la adivinanza';
  end if;
  if private.guess_wish_category('Auriculares, entradas y conciertos') <> 'music' then
    raise exception 'F: la categoría con más palabras no gana';
  end if;
  if private.guess_wish_category('!!!') <> 'other' then
    raise exception 'F: un título sin palabras no cae en «other»';
  end if;

  -- R4-002: el título puede llegar descompuesto (NFD), como «mo» + U+0301 + «vil». La app lo
  -- normaliza con `normalize(…, NFD)` y quitando U+0300–U+036F; la base tiene que dar lo mismo.
  if private.guess_wish_category('mo' || U&'\0301' || 'vil') <> 'tech' then
    raise exception 'F: un título en NFD («mo´vil») no cae en tech';
  end if;
  -- La eñe se lee como ene, igual que en `normalizeForGuess`.
  if private.guess_wish_category('Muñeca') <> 'games' then
    raise exception 'F: «Muñeca» no cae en juegos y juguetes';
  end if;

  -- A3: las minúsculas no dependen de la collation. Con la collation «C» un `lower()` a secas no baja
  -- «Á», así que el mismo título tiene que dar la misma clave que en la collation de la base.
  if private.guess_wish_category('CÁMARA DE FOTOS') <> 'tech' then
    raise exception 'F: «CÁMARA DE FOTOS» no cae en tech';
  end if;
  if private.guess_wish_category(('CÁMARA DE FOTOS') collate "C") <> 'tech' then
    raise exception 'F: con la collation «C» la mayúscula acentuada no baja a minúscula';
  end if;
  raise notice 'ok F la función es immutable, no la llama nadie y adivina como el cliente';
end $$;

-- C: volver a correr el fichero no cambia ninguna fila (R3-001, R4-001).
-- La dueña elige a mano dos categorías: «Libros» en un deseo y «Otro regalo» en otro cuyo título
-- adivina «Calzado». La segunda ejecución del fichero no puede pisar ninguna, porque el relleno sólo
-- corre en la ejecución que crea la columna.
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9b10000-0000-4000-8000-000000000001","role":"authenticated"}';
update public.wishlist_items set category = 'books' where id = 'e9b10000-aaaa-4000-8000-000000000001';
update public.wishlist_items set category = 'other' where id = 'e9b10000-aaaa-4000-8000-000000000002';
reset role;
-- Sin usuario (como la migración): el relleno corre con el rol de la base, no con el de la dueña.
set local request.jwt.claims = '{}';

-- La foto de la tabla antes de repetir el fichero.
create temporary table t9b1_before as
select id, category from public.wishlist_items;

-- El bloque de la migración, tal cual: mira si la columna está y, como ya está, no hace nada.
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'wishlist_items'
      and column_name = 'category'
  ) then
    alter table public.wishlist_items
      add column category text not null default 'other';

    alter table public.wishlist_items
      add constraint wishlist_items_category_check
      check (category in ('tech', 'music', 'experiences', 'home', 'food', 'sport', 'books', 'clothes', 'shoes', 'games', 'beauty', 'other'));

    comment on column public.wishlist_items.category is
      'Clave de categoría (sistema-nuevo.md §9.1): tech, music, experiences, home, food, sport, books, clothes, shoes, games, beauty, other. Nunca nula; sin adivinar, other.';

    update public.wishlist_items
    set category = private.guess_wish_category(title)
    where category = 'other'
      and private.guess_wish_category(title) <> 'other';
  end if;
end $$;

do $$
declare n int;
begin
  -- El «Otro regalo» elegido a mano con un título que adivina «Calzado» sigue en «other».
  select count(*) into n from public.wishlist_items
   where id = 'e9b10000-aaaa-4000-8000-000000000002' and category = 'other';
  if n <> 1 then raise exception 'C: la segunda ejecución pisó el «Otro regalo» elegido a mano'; end if;

  -- Y la que la dueña eligió «Libros» a mano sigue en «books».
  select count(*) into n from public.wishlist_items
   where id = 'e9b10000-aaaa-4000-8000-000000000001' and category = 'books';
  if n <> 1 then raise exception 'C: la segunda ejecución cambió una categoría elegida a mano'; end if;

  -- Ninguna fila de la tabla cambió de categoría: ni las adivinadas, ni las escritas a mano, ni las
  -- que siguen en el defecto.
  select count(*) into n
    from public.wishlist_items as w
    join t9b1_before as b on b.id = w.id
   where w.category is distinct from b.category;
  if n <> 0 then raise exception 'C: la segunda ejecución cambió % filas', n; end if;

  select count(*) into n from public.wishlist_items as w
   where not exists (select 1 from t9b1_before as b where b.id = w.id);
  if n <> 0 then raise exception 'C: la segunda ejecución creó % filas', n; end if;
  raise notice 'ok C/R3-001/R4-001 repetir el fichero no cambia ninguna fila ni pisa lo elegido a mano';
end $$;

drop table t9b1_before;

-- D: la categoría sigue la visibilidad de la fila.
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9b10000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items
   where id = 'e9b10000-aaaa-4000-8000-000000000001' and category = 'books';
  if n <> 1 then raise exception 'D: quien comparte grupo no lee la categoría del deseo'; end if;
  raise notice 'ok D la persona del grupo ve la categoría del deseo ajeno';
end $$;
reset role;

-- D/E: una persona ajena no ve la fila ni puede cambiar su categoría.
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9b10000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items
   where id = 'e9b10000-aaaa-4000-8000-000000000001' and category = 'books';
  if n <> 0 then raise exception 'D: una persona ajena lee el deseo (y su categoría)'; end if;

  update public.wishlist_items set category = 'beauty'
   where id = 'e9b10000-aaaa-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'E: un tercero cambió la categoría de un deseo ajeno (filas=%)', n; end if;
  raise notice 'ok D/E la persona ajena no ve ni escribe la categoría';
end $$;
reset role;

do $$
declare n int;
begin
  select count(*) into n from public.wishlist_items
   where id = 'e9b10000-aaaa-4000-8000-000000000001' and category = 'books';
  if n <> 1 then raise exception 'E: el intento de un tercero cambió la categoría'; end if;
  raise notice 'ok E el intento de un tercero no deja rastro';
end $$;

-- E (PRESERVE): el dueño sigue cambiando los detalles de su deseo, la categoría incluida.
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9b10000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare n int;
begin
  update public.wishlist_items set category = 'beauty'
   where id = 'e9b10000-aaaa-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'E: el dueño no pudo cambiar su propia categoría (filas=%)', n; end if;
  raise notice 'ok PRESERVE el dueño cambia su categoría como el resto de sus detalles';
end $$;
reset role;

do $$
declare v_category text;
begin
  select category into v_category from public.wishlist_items
   where id = 'e9b10000-aaaa-4000-8000-000000000001';
  if v_category <> 'beauty' then
    raise exception 'E: la categoría del dueño quedó como % y no beauty', v_category;
  end if;
end $$;

rollback;
