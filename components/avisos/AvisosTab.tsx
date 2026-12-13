import React from 'react';
import { AvisosScreen } from './AvisosScreen';
import { UpcomingCelebrations } from './celebrations/UpcomingCelebrations';
import { useUpdatesRow } from './updates/NovedadesRow';

/**
 * La pestaña Avisos (09 · S20, S21): la pantalla de T8a con sus dos huecos conectados. Las
 * «Próximas celebraciones» (T8d) se alimentan de los avisos que la pantalla ya cargó, y la fila de
 * «Novedades de la app» (T8e) cae en el tramo del día de su versión.
 */
export function AvisosTab({ userId }: { userId: string }) {
    const updatesRow = useUpdatesRow();

    return (
        <AvisosScreen
            userId={userId}
            celebrations={({ notifications, now }) => (
                <UpcomingCelebrations notifications={notifications} now={now} />
            )}
            updatesRow={updatesRow ?? undefined}
        />
    );
}
