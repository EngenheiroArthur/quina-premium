// No app com servidor não existe motor no aparelho: tudo vai para a API.
export function canal() { return <T,>(..._a: unknown[]): Promise<T> => Promise.reject(new Error('sem servidor')); }
