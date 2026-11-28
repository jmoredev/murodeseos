/**
 * Las tallas del perfil (10 · P2, S10): las listas cortas del artboard y la salida para lo que no
 * está en ellas.
 *
 * La decisión del propietario fue «lista corta + «Otra…» para lo que no esté»: el selector ofrece
 * seis tallas de camiseta, siete de pantalón y once de calzado, y una última opción «Otra…» que
 * descubre un campo de texto. Con eso el dedo no tiene que escribir «M» en un teclado, pero una
 * talla de antes que no esté en la lista —«42 larga»— **no se pierde**: se enseña como «Otra…» con
 * su texto y se guarda tal cual hasta que el usuario la cambie.
 *
 * Este módulo es la traducción entre lo que hay en la columna `text` y lo que enseñan los dos
 * controles (la lista y el texto), y al revés, para que las dos pantallas no la reimplementen.
 */

/** Tallas de camiseta: `XS`…`XXL`. */
export const SHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;

/** Tallas de pantalón: de dos en dos, como el artboard. */
export const PANTS_SIZES = ['36', '38', '40', '42', '44', '46', '48'] as const;

/** Tallas de calzado: 36…46, una a una. */
export const SHOE_SIZES = [
    '36',
    '37',
    '38',
    '39',
    '40',
    '41',
    '42',
    '43',
    '44',
    '45',
    '46',
] as const;

/** Las tres columnas de talla del perfil, con la lista que le toca. */
export type ProfileSizeKey = 'shirt_size' | 'pants_size' | 'shoe_size';

export const SIZE_OPTIONS: Record<ProfileSizeKey, readonly string[]> = {
    shirt_size: SHIRT_SIZES,
    pants_size: PANTS_SIZES,
    shoe_size: SHOE_SIZES,
};

/**
 * El valor del selector para «Otra…». No puede coincidir con una talla real, y por eso empieza por
 * un guion bajo: `toSizeChoice` sólo produce este valor cuando la columna trae algo que no está en
 * la lista.
 */
export const OTHER_SIZE = '__otra__';

/** Lo que enseñan los dos controles de una talla. */
export interface SizeChoice {
    /** Valor del selector: una talla de la lista, `OTHER_SIZE` o `''` (sin talla). */
    choice: string;
    /** Texto del campo de «Otra…»; vacío salvo que `choice` sea `OTHER_SIZE`. */
    other: string;
}

/**
 * Traduce la columna al estado del selector. Una talla guardada que no esté en la lista se conserva
 * entera en `other` y el selector queda en «Otra…», que es la regla de S10: nunca se pierde.
 */
export function toSizeChoice(
    stored: string | null | undefined,
    sizes: readonly string[],
): SizeChoice {
    const valor = typeof stored === 'string' ? stored.trim() : '';

    if (!valor) return { choice: '', other: '' };
    if (sizes.includes(valor)) return { choice: valor, other: '' };

    return { choice: OTHER_SIZE, other: valor };
}

/**
 * Lo que se escribe en la columna: la talla elegida, el texto de «Otra…» sin espacios de sobra, o
 * `null` cuando no hay talla (Postgres espera `NULL`, no cadena vacía).
 */
export function sizeValue(choice: string, other: string): string | null {
    if (choice === OTHER_SIZE) {
        const texto = other.trim();

        return texto === '' ? null : texto;
    }

    return choice === '' ? null : choice;
}
