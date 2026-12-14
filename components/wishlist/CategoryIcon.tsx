import React from 'react';
import { View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { categoryMeta } from '@/lib/wishlist/category';

/**
 * El icono de la categoría de un deseo (T9b2 · S23, S24, S25 · `sistema-nuevo.md` §9.1, §9.2).
 *
 * La app pinta los deseos con el icono de su categoría y **nunca** con la foto (S3, S14), y la
 * decisión del propietario (S25) es que ese dibujo salga de **MaterialCommunityIcons**: Feather, la
 * familia del resto del chrome, no tiene siete de los doce. Por eso vive aquí y no en
 * `components/ui/AppIcon.tsx`: son dos familias con dos trabajos —el chrome de control y el dato de
 * la categoría— y el guardián `__tests__/icon-chrome.test.ts` lo deja escrito.
 *
 * Lo que este fichero NO decide: qué icono, qué color y qué familia tiene cada categoría. Eso es
 * `lib/wishlist/category.ts`, la única lista, compartida con la migración de T9b1. Aquí sólo se
 * pinta `categoryMeta(clave)`.
 *
 * El glifo se oculta al lector de pantalla porque **el color y el dibujo nunca van solos** (§9.2):
 * cada sitio que lo pinta escribe al lado el nombre de la categoría, que es el dato accesible.
 */

export interface CategoryIconProps {
    /** La clave guardada en `wishlist_items.category`; vacía o rara se lee como «Otro regalo». */
    category?: string | null;
    /** Tamaño del glifo en px (§9.2): 36 en la banda, 28 en la fila, 23 en el selector. */
    size?: number;
    /** Clases del trazo; sin ellas, el de la familia (§9.1). */
    className?: string;
    testID?: string;
}

export function CategoryIcon({ category, size = 36, className, testID }: CategoryIconProps) {
    const meta = categoryMeta(category);

    return (
        <MaterialCommunityIcons
            name={meta.glyph}
            size={size}
            className={className ?? meta.stroke}
            testID={testID}
            // Las tres formas de decirlo: `aria-hidden` es la que llega al DOM en web (React Native
            // Web no traduce `accessibilityElementsHidden`) y las otras dos, las de nativo.
            aria-hidden
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        />
    );
}

/** Los cuatro tamaños de caja que dibuja §9.2. */
export type CategoryTileSize = 40 | 44 | 52 | 56;

/**
 * El radio de cada caja, en el orden de §9.2: el selector del formulario y la fila compacta llevan
 * `--r-xs`/`--r-sm`, y la rejilla de categorías `--r-md`. Van como clases literales y no como
 * `style` porque NativeWind sólo compila las clases que ve escritas.
 */
const RADIO: Record<CategoryTileSize, string> = {
    40: 'rounded-[12px]',
    44: 'rounded-[12px]',
    52: 'rounded-[14px]',
    56: 'rounded-[16px]',
};

/** El glifo que pide cada caja en §9.2, para no repetirlo en cada llamada. */
const GLIFO_POR_TAMANO: Record<CategoryTileSize, number> = {
    40: 23,
    44: 24,
    52: 28,
    56: 30,
};

export interface CategoryTileProps {
    category?: string | null;
    /** El lado de la caja en px (§9.2). */
    size?: CategoryTileSize;
    /** El tamaño del glifo; por defecto, el de §9.2 para esa caja. */
    iconSize?: number;
    testID?: string;
    className?: string;
}

/**
 * El glifo dentro de su caja de color: la fila de Recibidos (52), «Otros deseos» (44), el resumen
 * del selector (40) y las doce opciones grandes (56).
 *
 * El fondo sale de la familia de la categoría y la caja se oculta al lector de pantalla: el nombre
 * de la categoría se escribe al lado, en su fila, y dos veces sería ruido.
 */
export function CategoryTile({
    category,
    size = 52,
    iconSize,
    testID,
    className,
}: CategoryTileProps) {
    const meta = categoryMeta(category);

    return (
        <View
            testID={testID}
            className={`${RADIO[size]} shrink-0 items-center justify-center ${meta.background} ${className ?? ''}`}
            style={{ width: size, height: size }}
            aria-hidden
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        >
            <CategoryIcon category={category} size={iconSize ?? GLIFO_POR_TAMANO[size]} />
        </View>
    );
}
