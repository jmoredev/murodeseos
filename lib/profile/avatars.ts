/**
 * Los doce dibujos del perfil (10 · P3, hoja «Elige tu dibujo»).
 *
 * El orden y los nombres son los del artboard, y el nombre es lo que un lector de pantalla lee
 * («Guitarra · Elegido»): el emoji es decorativo para quien lo ve, pero sin nombre sería un carácter
 * suelto para quien no.
 *
 * Los doce son la oferta, **no** la lista cerrada de lo guardado: un perfil con un emoji de antes que
 * no esté aquí se sigue mostrando tal cual (S11) y sólo se cambia si el usuario elige otro.
 */

export interface ProfileAvatarOption {
    emoji: string;
    name: string;
}

export const AVATARS: readonly ProfileAvatarOption[] = [
    { emoji: '🌻', name: 'Girasol' },
    { emoji: '🎸', name: 'Guitarra' },
    { emoji: '👵', name: 'Abuela' },
    { emoji: '🚲', name: 'Bicicleta' },
    { emoji: '📚', name: 'Libros' },
    { emoji: '⚽', name: 'Balón' },
    { emoji: '🐱', name: 'Gato' },
    { emoji: '🌙', name: 'Luna' },
    { emoji: '🎨', name: 'Paleta de pintor' },
    { emoji: '🎧', name: 'Auriculares' },
    { emoji: '🌷', name: 'Tulipán' },
    { emoji: '🍰', name: 'Tarta' },
] as const;
