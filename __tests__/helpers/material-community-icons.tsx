import React from 'react';
import { Text } from 'react-native';

/**
 * Mock de **MaterialCommunityIcons** para jsdom: la familia del icono de categoría (S25).
 *
 * El paquete real no se puede cargar en node —`@expo/vector-icons/build/createIconSet.js` es JSX sin
 * transformar y revienta el parseo de Vite—, así que se pinta el **nombre del glifo** como texto, con
 * el tamaño recibido, igual que el `<Text>` interno del paquete.
 *
 * Se resuelve **globalmente** desde `vitest.config.ts`, en el mismo sitio y de la misma forma que el
 * mock de Feather (`test/mocks/expo-vector-icons.tsx`):
 *
 * ```ts
 * '@expo/vector-icons/MaterialCommunityIcons': path.resolve(__dirname, './__tests__/helpers/material-community-icons.tsx'),
 * ```
 *
 * Así ningún fichero de prueba tiene que declararlo: cualquier test que pinte una categoría recibe
 * este mock sin saberlo. Antes de T9b2 la familia no se usaba en componentes, y por eso no había
 * alias; el mock sí es de la casa (`test/mocks/`), pero vive aquí porque `__tests__/` es la superficie
 * de este tramo.
 */
export function MaterialCommunityIcons({
    name,
    size = 20,
    style,
    testID,
    accessibilityElementsHidden,
    importantForAccessibility,
    ...rest
}: {
    name?: string;
    size?: number;
    style?: object;
    testID?: string;
    accessibilityElementsHidden?: boolean;
    importantForAccessibility?: 'auto' | 'yes' | 'no' | 'no-hide-descendants';
    [key: string]: unknown;
}) {
    return (
        <Text
            style={[style, { fontSize: size }]}
            testID={testID}
            accessibilityElementsHidden={accessibilityElementsHidden}
            importantForAccessibility={importantForAccessibility}
            {...rest}
        >
            {name}
        </Text>
    );
}

export default MaterialCommunityIcons;
