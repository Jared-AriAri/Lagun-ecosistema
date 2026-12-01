export async function queryWithOptionalAuthor<T>(
    includeAuthor: boolean,
    query: (includeAuthor: boolean) => PromiseLike<{
        data: T | null;
        error: { code?: string } | null;
        status: number;
    }>,
) {
    const response = await query(includeAuthor);
    return includeAuthor && response.error?.code === '42501' ? await query(false) : response;
}
