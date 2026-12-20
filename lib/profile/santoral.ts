/**
 * El santoral propio (02 · 1c, S27): la lista completa limpiada de la fuente fijada
 * por el propietario (icalendario.net/fiestas-religiosas/santoral, 307 nombres).
 *
 * La clave es el primer nombre en minúsculas y sin acentos (la búsqueda no distingue
 * mayúsculas ni tildes) y conserva TODAS las fechas de cada nombre como [mes, día],
 * en orden ascendente. La sugerencia usa la primera del año. La fuente sólo trae el
 * nombre, no el título del santo, así que la frase no lleva paréntesis.
 *
 * Generado a partir de `test-results/santoral-icalendario.json` (no versionado): no se
 * lee ningún fichero ni servicio en tiempo de ejecución.
 */

export type SaintDate = readonly [month: number, day: number];

export interface SantoralEntry {
    name: string;
    dates: readonly SaintDate[];
}

export const SANTORAL: Readonly<Record<string, SantoralEntry>> = {
    "abel": { name: "Abel", dates: [[8, 6]] }, "adelaida": { name: "Adelaida", dates: [[12, 16]] },
    "adriana": { name: "Adriana", dates: [[9, 8]] }, "adrian": { name: "Adrián", dates: [[3, 5], [9, 9]] },
    "agapito": { name: "Agapito", dates: [[3, 16]] }, "agaton": { name: "Agatón", dates: [[1, 10]] },
    "agustin": { name: "Agustín", dates: [[5, 5], [8, 28]] }, "alba": { name: "Alba", dates: [[7, 24]] },
    "alberto": { name: "Alberto", dates: [[7, 27]] }, "alejandro": { name: "Alejandro", dates: [[5, 3]] },
    "alejo": { name: "Alejo", dates: [[2, 17]] }, "alfonso": { name: "Alfonso", dates: [[8, 1]] },
    "alfredo": { name: "Alfredo", dates: [[8, 14]] }, "alicia": { name: "Alicia", dates: [[6, 28]] },
    "alonso": { name: "Alonso", dates: [[10, 31]] }, "amadeo": { name: "Amadeo", dates: [[3, 31]] },
    "amador": { name: "Amador", dates: [[5, 1]] }, "ambrosio": { name: "Ambrosio", dates: [[12, 7]] },
    "amelia": { name: "Amelia", dates: [[6, 2], [9, 20]] }, "ana": { name: "Ana", dates: [[7, 26]] },
    "anabel": { name: "Anabel", dates: [[7, 4]] }, "anastasia": { name: "Anastasia", dates: [[4, 15]] },
    "anastasio": { name: "Anastasio", dates: [[1, 22]] }, "andres": { name: "Andrés", dates: [[10, 30], [11, 30]] },
    "anselmo": { name: "Anselmo", dates: [[4, 21]] }, "antonino": { name: "Antonino", dates: [[4, 20]] },
    "antonio": { name: "Antonio", dates: [[1, 17]] }, "apolonia": { name: "Apolonia", dates: [[2, 9]] },
    "apolonio": { name: "Apolonio", dates: [[4, 18]] }, "aquilino": { name: "Aquilino", dates: [[1, 4]] },
    "araceli": { name: "Araceli", dates: [[5, 2]] }, "ariadna": { name: "Ariadna", dates: [[9, 17]] },
    "aroa": { name: "Aroa", dates: [[7, 23]] }, "arturo": { name: "Arturo", dates: [[9, 1]] },
    "aurelio": { name: "Aurelio", dates: [[11, 12]] }, "bartolome": { name: "Bartolomé", dates: [[8, 24]] },
    "basilio": { name: "Basilio", dates: [[1, 2]] }, "beatriz": { name: "Beatriz", dates: [[1, 18]] },
    "begona": { name: "Begoña", dates: [[7, 5]] }, "belen": { name: "Belén", dates: [[12, 24]] },
    "benedicto": { name: "Benedicto", dates: [[5, 8]] }, "benita": { name: "Benita", dates: [[1, 14]] },
    "bernabe": { name: "Bernabé", dates: [[6, 11]] }, "bernardino": { name: "Bernardino", dates: [[5, 20]] },
    "bernardo": { name: "Bernardo", dates: [[8, 20], [8, 23], [8, 25], [12, 4]] }, "berta": { name: "Berta", dates: [[3, 24]] },
    "blas": { name: "Blas", dates: [[2, 3]] }, "bonifacio": { name: "Bonifacio", dates: [[6, 5]] },
    "bruno": { name: "Bruno", dates: [[10, 6]] }, "brigida": { name: "Brígida", dates: [[10, 8]] },
    "buenaventura": { name: "Buenaventura", dates: [[7, 15]] }, "calixto": { name: "Calixto", dates: [[4, 16], [10, 14]] },
    "camilo": { name: "Camilo", dates: [[7, 14]] }, "carlos": { name: "Carlos", dates: [[11, 4]] },
    "carlota": { name: "Carlota", dates: [[7, 3]] }, "carmen": { name: "Carmen", dates: [[7, 16]] },
    "catalina": { name: "Catalina", dates: [[4, 29]] }, "cayo": { name: "Cayo", dates: [[3, 10]] },
    "cecilia": { name: "Cecilia", dates: [[11, 22]] }, "cecilio": { name: "Cecilio", dates: [[2, 1]] },
    "celso": { name: "Celso", dates: [[4, 1], [11, 21]] }, "cesareo": { name: "Cesáreo", dates: [[2, 25]] },
    "cirilo": { name: "Cirilo", dates: [[3, 4], [10, 28]] }, "clara": { name: "Clara", dates: [[8, 11]] },
    "claudio": { name: "Claudio", dates: [[6, 3]] }, "clemente": { name: "Clemente", dates: [[11, 23]] },
    "cornelio": { name: "Cornelio", dates: [[9, 16]] }, "cosme": { name: "Cosme", dates: [[9, 26]] },
    "crispin": { name: "Crispín", dates: [[11, 19]] }, "cristina": { name: "Cristina", dates: [[6, 26]] },
    "cristobal": { name: "Cristóbal", dates: [[7, 10]] }, "crisostomo": { name: "Crisóstomo", dates: [[9, 13]] },
    "cruz": { name: "Cruz", dates: [[9, 14]] }, "castor": { name: "Cástor", dates: [[12, 28]] },
    "cesar": { name: "César", dates: [[8, 26]] }, "dalmacio": { name: "Dalmacio", dates: [[12, 5]] },
    "damian": { name: "Damián", dates: [[2, 21]] }, "daniel": { name: "Daniel", dates: [[12, 11]] },
    "dario": { name: "Darío", dates: [[12, 19]] }, "david": { name: "David", dates: [[12, 29]] },
    "demetrio": { name: "Demetrio", dates: [[4, 9]] }, "deodato": { name: "Deodato", dates: [[11, 8]] },
    "deogracias": { name: "Deogracias", dates: [[3, 22]] }, "desiderio": { name: "Desiderio", dates: [[5, 23]] },
    "desire": { name: "Desiré", dates: [[7, 29]] }, "dimas": { name: "Dimas", dates: [[3, 25]] },
    "dionisio": { name: "Dionisio", dates: [[10, 9], [11, 17]] }, "dolores": { name: "Dolores", dates: [[3, 26], [9, 15]] },
    "domingo": { name: "Domingo", dates: [[8, 8], [12, 20]] }, "donato": { name: "Donato", dates: [[2, 4]] },
    "dorotea": { name: "Dorotea", dates: [[2, 6]] }, "doroteo": { name: "Doroteo", dates: [[3, 28]] },
    "edgar": { name: "Edgar", dates: [[7, 8]] }, "eduardo": { name: "Eduardo", dates: [[10, 13]] },
    "efren": { name: "Efrén", dates: [[6, 9]] }, "elena": { name: "Elena", dates: [[8, 18]] },
    "eleuterio": { name: "Eleuterio", dates: [[2, 20]] }, "eliseo": { name: "Eliseo", dates: [[6, 14]] },
    "eloy": { name: "Eloy", dates: [[12, 1]] }, "elvira": { name: "Elvira", dates: [[1, 25]] },
    "emiliano": { name: "Emiliano", dates: [[12, 6]] }, "engracia": { name: "Engracia", dates: [[4, 26]] },
    "epifanio": { name: "Epifanio", dates: [[4, 7]] }, "erasmo": { name: "Erasmo", dates: [[11, 25]] },
    "ernesto": { name: "Ernesto", dates: [[11, 7]] }, "esperanza": { name: "Esperanza", dates: [[12, 18]] },
    "esteban": { name: "Esteban", dates: [[8, 16], [12, 26]] }, "ester": { name: "Ester", dates: [[5, 25]] },
    "eufemia": { name: "Eufemia", dates: [[3, 20]] }, "eugenia": { name: "Eugenia", dates: [[6, 20], [9, 11]] },
    "eugenio": { name: "Eugenio", dates: [[9, 25], [11, 15]] }, "eulalia": { name: "Eulalia", dates: [[2, 12]] },
    "eulogio": { name: "Eulogio", dates: [[1, 9]] }, "eusebio": { name: "Eusebio", dates: [[8, 2], [12, 2]] },
    "eutimio": { name: "Eutimio", dates: [[3, 11]] }, "eva": { name: "Eva", dates: [[6, 25], [9, 6]] },
    "evaristo": { name: "Evaristo", dates: [[10, 22], [10, 26]] }, "ezequiel": { name: "Ezequiel", dates: [[4, 10]] },
    "fabiola": { name: "Fabiola", dates: [[12, 27]] }, "federico": { name: "Federico", dates: [[7, 18]] },
    "felicidad": { name: "Felicidad", dates: [[3, 7]] }, "felipe": { name: "Felipe", dates: [[5, 26]] },
    "fermin": { name: "Fermín", dates: [[7, 7]] }, "fidel": { name: "Fidel", dates: [[4, 24]] },
    "filemon": { name: "Filemón", dates: [[3, 21]] }, "filiberto": { name: "Filiberto", dates: [[8, 22]] },
    "flavio": { name: "Flavio", dates: [[5, 7]] }, "flora": { name: "Flora", dates: [[10, 5], [11, 24]] },
    "florencio": { name: "Florencio", dates: [[5, 11], [10, 25]] }, "florentino": { name: "Florentino", dates: [[10, 16]] },
    "fortunato": { name: "Fortunato", dates: [[10, 24], [12, 15]] }, "francisca": { name: "Francisca", dates: [[3, 9]] },
    "francisco": { name: "Francisco", dates: [[1, 24], [10, 10]] }, "fulgencio": { name: "Fulgencio", dates: [[1, 16]] },
    "fatima": { name: "Fátima", dates: [[5, 13]] }, "felix": { name: "Félix", dates: [[5, 10]] },
    "gabino": { name: "Gabino", dates: [[2, 19]] }, "gabriel": { name: "Gabriel", dates: [[9, 29]] },
    "gema": { name: "Gema", dates: [[5, 18]] }, "genoveva": { name: "Genoveva", dates: [[1, 3]] },
    "gerardo": { name: "Gerardo", dates: [[7, 9], [7, 19], [10, 3]] }, "german": { name: "Germán", dates: [[5, 28], [10, 23]] },
    "gilberto": { name: "Gilberto", dates: [[2, 13]] }, "graciela": { name: "Graciela", dates: [[8, 21]] },
    "gregorio": { name: "Gregorio", dates: [[9, 3], [9, 30], [11, 20]] }, "guadalupe": { name: "Guadalupe", dates: [[12, 12]] },
    "guillermo": { name: "Guillermo", dates: [[6, 8]] }, "gustavo": { name: "Gustavo", dates: [[10, 27]] },
    "heliodoro": { name: "Heliodoro", dates: [[5, 6], [10, 21]] }, "heraclio": { name: "Heraclio", dates: [[3, 2]] },
    "hermenegildo": { name: "Hermenegildo", dates: [[4, 13]] }, "higinio": { name: "Higinio", dates: [[1, 11]] },
    "hilario": { name: "Hilario", dates: [[1, 13]] }, "honesto": { name: "Honesto", dates: [[11, 28]] },
    "honorato": { name: "Honorato", dates: [[12, 22]] }, "honorio": { name: "Honorio", dates: [[2, 27]] },
    "humberto": { name: "Humberto", dates: [[7, 2]] }, "ignacio": { name: "Ignacio", dates: [[7, 31]] },
    "ildefonso": { name: "Ildefonso", dates: [[1, 23]] }, "ines": { name: "Inés", dates: [[1, 21]] },
    "irene": { name: "Irene", dates: [[7, 20], [10, 20]] }, "irma": { name: "Irma", dates: [[9, 4]] },
    "isabel": { name: "Isabel", dates: [[11, 5]] }, "isaias": { name: "Isaías", dates: [[7, 6]] },
    "isidoro": { name: "Isidoro", dates: [[4, 17]] }, "isidro": { name: "Isidro", dates: [[5, 15]] },
    "ismael": { name: "Ismael", dates: [[6, 18]] }, "ivo": { name: "Ivo", dates: [[5, 19]] },
    "ivan": { name: "Iván", dates: [[6, 16]] }, "jacinto": { name: "Jacinto", dates: [[8, 17]] },
    "javier": { name: "Javier", dates: [[12, 3]] }, "jenaro": { name: "Jenaro", dates: [[4, 8], [9, 19]] },
    "jonas": { name: "Jonás", dates: [[3, 29], [9, 22]] }, "jorge": { name: "Jorge", dates: [[4, 23]] },
    "jose": { name: "José", dates: [[3, 19]] }, "juan": { name: "Juan", dates: [[6, 24]] },
    "juana": { name: "Juana", dates: [[5, 30]] }, "julio": { name: "Julio", dates: [[5, 27]] },
    "julian": { name: "Julián", dates: [[1, 28]] }, "justo": { name: "Justo", dates: [[5, 29], [8, 9]] },
    "lara": { name: "Lara", dates: [[7, 21]] }, "laura": { name: "Laura", dates: [[6, 1], [8, 12], [10, 19]] },
    "leandro": { name: "Leandro", dates: [[11, 13]] }, "leocadia": { name: "Leocadia", dates: [[12, 9]] },
    "leonardo": { name: "Leonardo", dates: [[11, 6]] }, "leoncio": { name: "Leoncio", dates: [[9, 12]] },
    "leonor": { name: "Leonor", dates: [[2, 22]] }, "leon": { name: "León", dates: [[3, 1]] },
    "lorenzo": { name: "Lorenzo", dates: [[8, 10], [9, 28]] }, "loreto": { name: "Loreto", dates: [[12, 10]] },
    "lourdes": { name: "Lourdes", dates: [[2, 11]] }, "lucas": { name: "Lucas", dates: [[10, 18]] },
    "luciano": { name: "Luciano", dates: [[1, 8]] }, "lucio": { name: "Lucio", dates: [[4, 22]] },
    "lucia": { name: "Lucía", dates: [[12, 13]] }, "luis": { name: "Luis", dates: [[6, 21]] },
    "luisa": { name: "Luisa", dates: [[3, 15]] }, "lydia": { name: "Lydia", dates: [[8, 3]] },
    "lazaro": { name: "Lázaro", dates: [[3, 27]] }, "macario": { name: "Macario", dates: [[1, 15]] },
    "magin": { name: "Magín", dates: [[6, 12]] }, "marcela": { name: "Marcela", dates: [[1, 31]] },
    "marcos": { name: "Marcos", dates: [[4, 25]] }, "margarita": { name: "Margarita", dates: [[11, 16]] },
    "mariano": { name: "Mariano", dates: [[8, 19], [10, 17]] }, "marino": { name: "Marino", dates: [[3, 3]] },
    "mario": { name: "Mario", dates: [[1, 19]] }, "marta": { name: "Marta", dates: [[2, 23]] },
    "martina": { name: "Martina", dates: [[1, 30]] }, "martin": { name: "Martín", dates: [[11, 11]] },
    "maria": { name: "María", dates: [[7, 1], [8, 15]] }, "mateo": { name: "Mateo", dates: [[9, 21]] },
    "matilde": { name: "Matilde", dates: [[3, 14]] }, "matias": { name: "Matías", dates: [[5, 14]] },
    "maximiliano": { name: "Maximiliano", dates: [[3, 12]] }, "melisa": { name: "Melisa", dates: [[6, 19]] },
    "mercedes": { name: "Mercedes", dates: [[9, 24]] }, "milagros": { name: "Milagros", dates: [[11, 26]] },
    "modesto": { name: "Modesto", dates: [[11, 10]] }, "moises": { name: "Moisés", dates: [[2, 7], [9, 2]] },
    "montserrat": { name: "Montserrat", dates: [[4, 27]] }, "monica": { name: "Mónica", dates: [[8, 27]] },
    "nadia": { name: "Nadia", dates: [[8, 7]] }, "nazario": { name: "Nazario", dates: [[1, 12]] },
    "nereo": { name: "Nereo", dates: [[5, 12]] }, "nicanor": { name: "Nicanor", dates: [[6, 4]] },
    "nicasio": { name: "Nicasio", dates: [[12, 14]] }, "norberto": { name: "Norberto", dates: [[6, 6]] },
    "nuria": { name: "Nuria", dates: [[7, 11]] }, "nestor": { name: "Néstor", dates: [[2, 26]] },
    "olegario": { name: "Olegario", dates: [[3, 6]] }, "oliverio": { name: "Oliverio", dates: [[7, 22]] },
    "onesimo": { name: "Onésimo", dates: [[2, 16]] }, "osvaldo": { name: "Osvaldo", dates: [[8, 5]] },
    "pablo": { name: "Pablo", dates: [[6, 30]] }, "pacomio": { name: "Pacomio", dates: [[5, 9]] },
    "pancrasio": { name: "Pancrasio", dates: [[4, 3]] }, "pascual": { name: "Pascual", dates: [[5, 17]] },
    "patricio": { name: "Patricio", dates: [[3, 17]] }, "paula": { name: "Paula", dates: [[1, 26]] },
    "paulino": { name: "Paulino", dates: [[5, 4]] }, "paz": { name: "Paz", dates: [[12, 30]] },
    "pedro": { name: "Pedro", dates: [[6, 29]] }, "peregrino": { name: "Peregrino", dates: [[6, 13]] },
    "pilar": { name: "Pilar", dates: [[10, 12]] }, "platon": { name: "Platón", dates: [[4, 4]] },
    "prudencio": { name: "Prudencio", dates: [[4, 28]] }, "pio": { name: "Pío", dates: [[4, 30]] },
    "quirino": { name: "Quirino", dates: [[3, 30]] }, "raimundo": { name: "Raimundo", dates: [[1, 7]] },
    "ramon": { name: "Ramón", dates: [[8, 31]] }, "raquel": { name: "Raquel", dates: [[7, 17]] },
    "remigio": { name: "Remigio", dates: [[10, 1]] }, "ricardo": { name: "Ricardo", dates: [[4, 2]] },
    "rita": { name: "Rita", dates: [[5, 22]] }, "roberto": { name: "Roberto", dates: [[6, 7]] },
    "rocio": { name: "Rocío", dates: [[4, 11]] }, "rodrigo": { name: "Rodrigo", dates: [[3, 13]] },
    "roman": { name: "Román", dates: [[11, 18]] }, "rosa": { name: "Rosa", dates: [[6, 10], [8, 30]] },
    "rosalia": { name: "Rosalía", dates: [[9, 10]] }, "rosario": { name: "Rosario", dates: [[10, 7]] },
    "ruben": { name: "Rubén", dates: [[8, 4]] }, "rufino": { name: "Rufino", dates: [[2, 28]] },
    "sabina": { name: "Sabina", dates: [[8, 29]] }, "salvador": { name: "Salvador", dates: [[3, 18]] },
    "santiago": { name: "Santiago", dates: [[7, 25]] }, "sara": { name: "Sara", dates: [[7, 13]] },
    "saturnino": { name: "Saturnino", dates: [[10, 29], [11, 29]] }, "sebastian": { name: "Sebastián", dates: [[1, 20]] },
    "secundino": { name: "Secundino", dates: [[5, 21]] }, "serapion": { name: "Serapión", dates: [[11, 14]] },
    "serena": { name: "Serena", dates: [[6, 17]] }, "sergio": { name: "Sergio", dates: [[2, 24]] },
    "severiano": { name: "Severiano", dates: [[11, 9]] }, "severo": { name: "Severo", dates: [[2, 15]] },
    "silvestre": { name: "Silvestre", dates: [[12, 31]] }, "silvia": { name: "Silvia", dates: [[11, 3]] },
    "simeon": { name: "Simeón", dates: [[2, 18]] }, "socorro": { name: "Socorro", dates: [[6, 27]] },
    "sofia": { name: "Sofía", dates: [[7, 12], [9, 18]] }, "soledad": { name: "Soledad", dates: [[10, 11]] },
    "sotera": { name: "Sotera", dates: [[2, 10]] }, "susana": { name: "Susana", dates: [[5, 24]] },
    "telesforo": { name: "Telesforo", dates: [[1, 5]] }, "teodoro": { name: "Teodoro", dates: [[2, 8]] },
    "teresa": { name: "Teresa", dates: [[10, 15]] }, "tiburcio": { name: "Tiburcio", dates: [[4, 14]] },
    "timoteo": { name: "Timoteo", dates: [[4, 6]] }, "timon": { name: "Timón", dates: [[4, 19]] },
    "tobias": { name: "Tobías", dates: [[11, 2]] }, "tomas": { name: "Tomás", dates: [[12, 21]] },
    "toribio": { name: "Toribio", dates: [[3, 23]] }, "valentin": { name: "Valentín", dates: [[2, 14]] },
    "valero": { name: "Valero", dates: [[1, 29]] }, "vicente": { name: "Vicente", dates: [[4, 5], [9, 27]] },
    "victoria": { name: "Victoria", dates: [[9, 23], [12, 23]] }, "victorino": { name: "Victorino", dates: [[9, 5]] },
    "virgilio": { name: "Virgilio", dates: [[11, 27]] }, "victor": { name: "Víctor", dates: [[4, 12], [8, 13]] },
    "yolanda": { name: "Yolanda", dates: [[12, 17]] }, "agueda": { name: "Águeda", dates: [[2, 5]] },
    "alvaro": { name: "Álvaro", dates: [[7, 30]] }, "angel": { name: "Ángel", dates: [[6, 22], [10, 2]] },
    "angela": { name: "Ángela", dates: [[1, 27]] }, "angeles": { name: "Ángeles", dates: [[9, 7]] },
    "oscar": { name: "Óscar", dates: [[6, 15]] }
};

/** Primer nombre, sin acentos y en minúsculas, para buscar en el mapa. */
export function normalizeSaintName(name: string): string {
    const first = name.trim().split(/\s+/)[0] ?? '';
    return first
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}

export interface SaintMatch {
    /** Nombre canónico del santoral. */
    name: string;
    /** Día y mes de la primera fecha del año (la que sugiere la pantalla). */
    day: number;
    month: number;
    /** Todas las fechas del nombre, como [mes, día]. */
    dates: readonly SaintDate[];
}

/** Busca el santo de un nombre; `null` si no está en la lista. */
export function findSaint(name: string): SaintMatch | null {
    const clave = normalizeSaintName(name);
    // `SANTORAL` es un objeto normal: sin esta guarda, un nombre como «constructor» o
    // «toString» resolvería una propiedad heredada del prototipo en vez de un santo.
    if (!Object.hasOwn(SANTORAL, clave)) return null;

    const entry = SANTORAL[clave];
    const first = entry?.dates[0];

    if (!entry || !first) return null;

    return { name: entry.name, day: first[1], month: first[0], dates: entry.dates };
}
