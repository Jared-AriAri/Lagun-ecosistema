import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { publicContent } from './public-content-cache';

describe('Caché del contenido público', () => {
    beforeEach(() => {
        const entries = new Map<string, Response>();
        vi.stubGlobal('caches', {
            open: async () => ({
                match: async (key: string) => entries.get(key)?.clone(),
                put: async (key: string, response: Response) => {
                    entries.set(key, response.clone());
                },
            }),
        });
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('recupera la última respuesta exitosa al perder la conexión', async () => {
        const published = [{ title: 'Noticia publicada' }];
        const query = vi.fn(async () => ({ data: published, error: null, status: 200 }));
        await expect(publicContent('news', query)).resolves.toEqual(published);

        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
        await expect(publicContent('news', query)).resolves.toEqual(published);
        expect(query).toHaveBeenCalledTimes(1);
    });

    it('conserva el resultado local si el servidor no está disponible', async () => {
        await publicContent('review', async () => ({ data: 'Reseña guardada', error: null }));
        const query = async () => ({ data: null, error: new Error('Temporal'), status: 503 });
        await expect(publicContent('review', query)).resolves.toBe('Reseña guardada');
    });

    it('respeta un rechazo del servidor aunque exista una respuesta previa', async () => {
        await publicContent('news', async () => ({ data: 'Noticia guardada', error: null }));
        const query = async () => ({ data: null, error: new Error('Acceso rechazado'), status: 403 });
        await expect(publicContent('news', query)).rejects.toThrow('Acceso rechazado');
    });
});
