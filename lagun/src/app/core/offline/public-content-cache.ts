const CACHE_NAME = 'lagun-public-content-v1';

export async function readPublicContent<T>(key: string): Promise<T | undefined> {
    try {
        const cache = await caches.open(CACHE_NAME);
        const response = await cache.match(cacheUrl(key));
        return await response?.json() as T | undefined;
    } catch {
        return undefined;
    }
}

async function savePublicContent<T>(key: string, data: T): Promise<void> {
    try {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(cacheUrl(key), Response.json(data));
    } catch {
        // The online result is still usable when browser storage is unavailable.
    }
}

function cacheUrl(key: string): string {
    return new URL('/__lagun_public_content/' + encodeURIComponent(key), location.origin).href;
}

export async function publicContent<T>(
    key: string,
    query: () => PromiseLike<{ data: T | null; error: unknown; status?: number }>,
    fallback?: () => Promise<T | undefined>,
): Promise<T | null> {
    const result = navigator.onLine === false
        ? { status: 0, data: null, error: new Error('Sin conexión.') }
        : await query();

    if (result.error) {
        if (result.status === 0 || (result.status ?? 0) >= 500) {
            const stored = await readPublicContent<T>(key);
            if (stored !== undefined) return stored;
            const alternative = await fallback?.();
            if (alternative !== undefined) return alternative;
        }
        throw result.error;
    }

    await savePublicContent(key, result.data);
    return result.data;
}
