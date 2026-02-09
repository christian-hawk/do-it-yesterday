export async function extractErrorMessage(err: any, fallback: string): Promise<string> {
    if (err?.error instanceof Blob) {
        try {
            const text = await err.error.text();
            const parsed = JSON.parse(text);
            return parsed?.message || parsed?.error?.message || fallback;
        } catch {
            return fallback;
        }
    }
    return err?.error?.message || err?.message || fallback;
}
