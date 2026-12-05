/**
 * Safely parses a Fetch Response body as JSON without throwing SyntaxError
 * if an upstream gateway or CDN returns HTML / plain text error pages.
 */
export async function safeParseJson<T = Record<string, any>>(
  response: Response
): Promise<{ ok: boolean; status: number; data: T | null; rawText: string }> {
  if (typeof (response as any).text === 'function') {
    let rawText = '';
    try {
      rawText = await response.text();
    } catch {
      return {
        ok: response.ok,
        status: response.status,
        data: null,
        rawText: '',
      };
    }

    if (!rawText) {
      return {
        ok: response.ok,
        status: response.status,
        data: null,
        rawText: '',
      };
    }

    try {
      const parsed = JSON.parse(rawText) as T;
      return {
        ok: response.ok,
        status: response.status,
        data: parsed,
        rawText,
      };
    } catch {
      return {
        ok: response.ok,
        status: response.status,
        data: null,
        rawText,
      };
    }
  }

  // Compatibility fallback for minimal test fetch mocks providing only .json()
  if (typeof (response as any).json === 'function') {
    try {
      const parsed = (await response.json()) as T;
      return {
        ok: response.ok,
        status: response.status,
        data: parsed,
        rawText: JSON.stringify(parsed ?? null),
      };
    } catch {
      return {
        ok: response.ok,
        status: response.status,
        data: null,
        rawText: '',
      };
    }
  }

  return {
    ok: response.ok,
    status: response.status,
    data: null,
    rawText: '',
  };
}
