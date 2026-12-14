-- T9b1 · S23/S24/S25 — Categoría del deseo: las 12 claves de `sistema-nuevo.md` §9.1, «other» por
-- defecto, nunca nula, y relleno de los deseos que ya existían adivinando por el título.
--
-- 1. `private.guess_wish_category(text)` adivina la categoría de un título con **la misma regla y la
--    misma lista de palabras** que `guessCategory` del cliente: el título se normaliza igual que
--    `normalizeForGuess` (descomposición NFD, fuera las marcas combinantes U+0300–U+036F y minúsculas
--    que no dependen de la collation), cada palabra vota a la raíz más larga que la empieza, gana la
--    categoría con más palabras y los empates los resuelve el orden de §9.1. Es `immutable` (mismo
--    título, misma categoría) y no la puede llamar nadie: `__tests__/wishlist/category-sql-parity.test.ts`
--    compara esta lista con la del cliente y falla si se separan.
--    Va primero porque el relleno la usa, y se queda después (no se borra): es la que la prueba de
--    paridad puede ejecutar.
-- 2. `public.wishlist_items.category text not null default 'other'` con un CHECK de las 12 claves,
--    su comentario y el relleno de los deseos existentes, **todo dentro del bloque que sólo entra si
--    la columna no está** (T9b1b, avisos R3-001/R4-001 y A2 de L92):
--      · repetir el fichero no reescribe ninguna fila, así que un «Otro regalo» elegido a mano —aunque
--        su título adivine otra cosa— se queda como está;
--      · el relleno sólo escribe las filas cuya adivinanza **no** es `other`, de modo que ni siquiera la
--        primera ejecución toca las que ya son «Otro regalo».
--    Se guarda la clave estable en inglés (`tech`, `music`, …, `other`), como `priority`: el nombre en
--    castellano y el icono viven en `lib/wishlist/category.ts` y se pueden cambiar sin migrar datos
--    (decisión del agente en S25). El defecto `other` es «Otro regalo»: siempre hay una categoría,
--    nunca vacía, y el deseo sin adivinar no se queda sin icono (S24).
--    El relleno no dispara el aviso `wish_received` (ese trigger sólo mira `received_at`) ni cambia
--    `priority`, `links` ni ninguna otra columna.
-- 3. Nada más cambia: la categoría es un detalle del deseo, así que sólo la escribe su dueño (política
--    UPDATE «Propietarios pueden actualizar sus deseos»; la prueba lo fija).
-- 4. La idempotencia se comprueba **sólo por nombre**: el bloque 2 mira si la columna existe en
--    `information_schema.columns` y, si está, no hace nada — no compara su tipo, su defecto ni sus
--    restricciones, así que una columna `category` creada a mano con otra forma se respeta tal cual.
-- Sus permisos quedan revocados para `public`, `anon` y `authenticated`; nadie la llama desde PostgREST.

-- 1. La adivinanza, con la lista de palabras del cliente (`lib/wishlist/category.ts`) y el orden de
--    §9.1 como número (`ord`) para desempatar.
create or replace function private.guess_wish_category(p_title text)
returns text
language sql
immutable
set search_path = ''
as $fn$
  with keywords(category, ord, keyword) as (
    values
      ('tech', 1, 'auricular'),
      ('tech', 1, 'movil'),
      ('tech', 1, 'telefono'),
      ('tech', 1, 'camara'),
      ('tech', 1, 'portatil'),
      ('tech', 1, 'ordenador'),
      ('tech', 1, 'tablet'),
      ('tech', 1, 'altavoz'),
      ('tech', 1, 'teclado'),
      ('tech', 1, 'monitor'),
      ('tech', 1, 'televisor'),
      ('tech', 1, 'cargador'),
      ('tech', 1, 'smartwatch'),
      ('tech', 1, 'impresora'),
      ('music', 2, 'concierto'),
      ('music', 2, 'entrada'),
      ('music', 2, 'teatro'),
      ('music', 2, 'festival'),
      ('music', 2, 'disco'),
      ('music', 2, 'vinilo'),
      ('music', 2, 'musica'),
      ('music', 2, 'album'),
      ('music', 2, 'gira'),
      ('music', 2, 'espectaculo'),
      ('experiences', 3, 'experiencia'),
      ('experiences', 3, 'taller'),
      ('experiences', 3, 'clase'),
      ('experiences', 3, 'curso'),
      ('experiences', 3, 'escapada'),
      ('experiences', 3, 'viaje'),
      ('experiences', 3, 'masaje'),
      ('experiences', 3, 'spa'),
      ('experiences', 3, 'visita'),
      ('experiences', 3, 'aventura'),
      ('experiences', 3, 'crucero'),
      ('home', 4, 'cafetera'),
      ('home', 4, 'menaje'),
      ('home', 4, 'decoracion'),
      ('home', 4, 'cocina'),
      ('home', 4, 'sarten'),
      ('home', 4, 'olla'),
      ('home', 4, 'vajilla'),
      ('home', 4, 'mantel'),
      ('home', 4, 'lampara'),
      ('home', 4, 'cojin'),
      ('home', 4, 'taza'),
      ('home', 4, 'sabana'),
      ('home', 4, 'bandeja'),
      ('home', 4, 'hogar'),
      ('food', 5, 'vino'),
      ('food', 5, 'dulce'),
      ('food', 5, 'cesta'),
      ('food', 5, 'chocolate'),
      ('food', 5, 'bombon'),
      ('food', 5, 'turron'),
      ('food', 5, 'cerveza'),
      ('food', 5, 'cafe'),
      ('food', 5, 'gourmet'),
      ('food', 5, 'jamon'),
      ('food', 5, 'aceite'),
      ('food', 5, 'queso'),
      ('food', 5, 'golosina'),
      ('food', 5, 'tarta'),
      ('sport', 6, 'deporte'),
      ('sport', 6, 'deportiv'),
      ('sport', 6, 'bici'),
      ('sport', 6, 'balon'),
      ('sport', 6, 'raqueta'),
      ('sport', 6, 'pesas'),
      ('sport', 6, 'gimnasio'),
      ('sport', 6, 'senderismo'),
      ('sport', 6, 'camping'),
      ('sport', 6, 'esqui'),
      ('sport', 6, 'patinete'),
      ('sport', 6, 'natacion'),
      ('sport', 6, 'futbol'),
      ('sport', 6, 'padel'),
      ('sport', 6, 'yoga'),
      ('books', 7, 'libro'),
      ('books', 7, 'novela'),
      ('books', 7, 'comic'),
      ('books', 7, 'cuento'),
      ('books', 7, 'ensayo'),
      ('books', 7, 'manga'),
      ('books', 7, 'poesia'),
      ('books', 7, 'biografia'),
      ('books', 7, 'saga'),
      ('books', 7, 'cuaderno'),
      ('clothes', 8, 'jersey'),
      ('clothes', 8, 'jersei'),
      ('clothes', 8, 'bolso'),
      ('clothes', 8, 'reloj'),
      ('clothes', 8, 'camisa'),
      ('clothes', 8, 'camiseta'),
      ('clothes', 8, 'pantalon'),
      ('clothes', 8, 'abrigo'),
      ('clothes', 8, 'bufanda'),
      ('clothes', 8, 'gorro'),
      ('clothes', 8, 'cinturon'),
      ('clothes', 8, 'mochila'),
      ('clothes', 8, 'calcetin'),
      ('clothes', 8, 'sudadera'),
      ('clothes', 8, 'falda'),
      ('clothes', 8, 'vestido'),
      ('clothes', 8, 'guante'),
      ('shoes', 9, 'zapatilla'),
      ('shoes', 9, 'zapato'),
      ('shoes', 9, 'bota'),
      ('shoes', 9, 'sandalia'),
      ('shoes', 9, 'zueco'),
      ('shoes', 9, 'chancla'),
      ('shoes', 9, 'alpargata'),
      ('games', 10, 'juego'),
      ('games', 10, 'juguete'),
      ('games', 10, 'puzle'),
      ('games', 10, 'puzzle'),
      ('games', 10, 'lego'),
      ('games', 10, 'consola'),
      ('games', 10, 'videojuego'),
      ('games', 10, 'muneca'),
      ('games', 10, 'ajedrez'),
      ('games', 10, 'parchis'),
      ('games', 10, 'playmobil'),
      ('beauty', 11, 'perfume'),
      ('beauty', 11, 'cosmetica'),
      ('beauty', 11, 'crema'),
      ('beauty', 11, 'maquillaje'),
      ('beauty', 11, 'colonia'),
      ('beauty', 11, 'champu'),
      ('beauty', 11, 'jabon'),
      ('beauty', 11, 'locion'),
      ('beauty', 11, 'labial'),
      ('beauty', 11, 'mascarilla')
  ),
  -- El título normalizado exactamente como `normalizeForGuess` en el cliente: NFD, fuera las marcas
  -- combinantes (así «mo» + U+0301 + «vil» y «móvil» dan lo mismo, y la eñe se lee como ene) y
  -- minúsculas con la collation «C» explícita, que después de quitar las marcas sólo tiene que bajar
  -- ASCII: `lower()` a secas depende de `lc_ctype` y en «C» no bajaría «Á».
  normalised as (
    select lower(
      regexp_replace(
        normalize(coalesce(p_title, ''), NFD),
        U&'[\0300-\036f]',
        '',
        'g'
      ) collate "C"
    ) as t
  ),
  -- Las palabras del título, sin vacías y sin repetir (una vez cada una, no una por mención).
  words as (
    select distinct w.word
    from normalised
    cross join lateral regexp_split_to_table(normalised.t, '[^a-z0-9]+') as w(word)
    where w.word <> ''
  ),
  matches as (
    select k.category, k.ord, w.word, length(k.keyword) as len
    from words as w
    join keywords as k on w.word like k.keyword || '%'
  ),
  -- Cada palabra se queda con la raíz más larga que la empieza; a igual longitud, el orden de §9.1.
  per_word as (
    select distinct on (word) word, category, ord, len
    from matches
    order by word, len desc, ord
  ),
  scores as (
    select category, count(*) as hits, min(ord) as ord
    from per_word
    group by category
  )
  select coalesce(
    (select category from scores order by hits desc, ord limit 1),
    'other'
  );
$fn$;

revoke all on function private.guess_wish_category(text) from public, anon, authenticated;

-- 2. La columna, su CHECK, su comentario y el relleno: sólo en la ejecución que la crea. La guarda
--    mira el nombre y nada más (punto 4 de la cabecera).
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'wishlist_items'
      and column_name = 'category'
  ) then
    -- Texto, doce valores y «other» por defecto. Nunca nula.
    alter table public.wishlist_items
      add column category text not null default 'other';

    alter table public.wishlist_items
      add constraint wishlist_items_category_check
      check (category in ('tech', 'music', 'experiences', 'home', 'food', 'sport', 'books', 'clothes', 'shoes', 'games', 'beauty', 'other'));

    comment on column public.wishlist_items.category is
      'Clave de categoría (sistema-nuevo.md §9.1): tech, music, experiences, home, food, sport, books, clothes, shoes, games, beauty, other. Nunca nula; sin adivinar, other.';

    -- El relleno de los deseos que ya existían (S25, «adivinarla por el título en la migración»): sólo
    -- las filas cuya adivinanza da una categoría de verdad, nunca las que se quedan en «other».
    update public.wishlist_items
    set category = private.guess_wish_category(title)
    where category = 'other'
      and private.guess_wish_category(title) <> 'other';
  end if;
end $$;
