import React from 'react';
import { View } from 'react-native';

/**
 * Un corazón **relleno** dibujado con tres piezas: un cuadrado girado 45° y dos círculos en sus
 * lados de arriba.
 *
 * Existe porque la familia de iconos de la app (Feather, vía `AppIcon`) sólo trae el contorno del
 * corazón, y la ilusión del artboard 05 se lee por corazones llenos frente a vacíos. Un glifo «♥» no
 * vale: varias plataformas lo pintan como emoji rojo, fuera de la paleta. El color llega por
 * `className` (fondo), como el resto de la app.
 *
 * Geometría (lado del cuadrado `a`, diagonal `D = a·√2`): los círculos, de diámetro `a`, se centran en
 * el punto medio de los dos lados superiores del rombo. El conjunto mide `a·(1 + √2/2)` de ancho y
 * `a·(3√2/4 + 1/2)` de alto; se ajusta al 84 % de la caja para igualar el dibujo del contorno de
 * Feather, que deja aire dentro de su caja.
 */
export function FilledHeart({
    size = 17,
    className = 'bg-primary',
    testID,
}: {
    size?: number;
    className?: string;
    testID?: string;
}) {
    const ancho = size * 0.84;
    const a = ancho / (1 + Math.SQRT2 / 2);
    const D = a * Math.SQRT2;
    const alto = a * ((3 * Math.SQRT2) / 4 + 0.5);

    const cx = size / 2;
    const cy = (size - alto) / 2 + D / 4 + a / 2;

    const pieza = (centroX: number, centroY: number) => ({
        position: 'absolute' as const,
        width: a,
        height: a,
        left: centroX - a / 2,
        top: centroY - a / 2,
    });

    return (
        <View testID={testID} style={{ width: size, height: size }}>
            <View
                testID="wish-heart-part"
                className={className}
                style={[pieza(cx, cy), { transform: [{ rotate: '45deg' }] }]}
            />
            <View
                testID="wish-heart-part"
                className={className}
                style={[pieza(cx - D / 4, cy - D / 4), { borderRadius: a / 2 }]}
            />
            <View
                testID="wish-heart-part"
                className={className}
                style={[pieza(cx + D / 4, cy - D / 4), { borderRadius: a / 2 }]}
            />
        </View>
    );
}
