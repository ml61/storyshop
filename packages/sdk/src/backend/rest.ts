/**
 * Zero-dependency Firestore REST client.
 *
 * Why: the stories carousel only needs ONE read (embed config) and fire-and-forget event writes.
 * Shipping the Firestore JS SDK (~90 KB gz) for that would hurt the merchant's page speed,
 * so the hot path talks to the Firestore REST API with plain fetch(). The full SDK is only
 * lazy-loaded by the live player, where realtime listeners are actually needed.
 */
import { firebaseConfig } from '../env';

type FsValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { mapValue: { fields?: Record<string, FsValue> } }
  | { arrayValue: { values?: FsValue[] } };

const root = () =>
  `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;

export function decode(v: FsValue): unknown {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields ?? {});
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(decode);
  return null;
}

export function decodeFields(fields: Record<string, FsValue>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) out[k] = decode(v);
  return out;
}

export function encode(x: unknown): FsValue {
  if (x === null || x === undefined) return { nullValue: null };
  if (typeof x === 'string') return { stringValue: x };
  if (typeof x === 'boolean') return { booleanValue: x };
  if (typeof x === 'number') return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(encode) } };
  if (typeof x === 'object') return { mapValue: { fields: encodeFields(x as Record<string, unknown>) } };
  return { nullValue: null };
}

export function encodeFields(obj: Record<string, unknown>): Record<string, FsValue> {
  const out: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = encode(v);
  return out;
}

/** GET a single document. Resolves null on 404. Aborts after `timeoutMs` so a slow backend never blocks rendering. */
export async function getDocument<T>(path: string, timeoutMs = 2500): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${root()}/${path}?key=${firebaseConfig.apiKey}`, { signal: ctrl.signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Firestore GET ${res.status}`);
    const json = (await res.json()) as { fields?: Record<string, FsValue> };
    return decodeFields(json.fields ?? {}) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Create many documents in one atomic commit (1 HTTP request per batch). `keepalive` survives page unload. */
export async function createDocuments(
  collectionPath: string,
  docs: { id: string; data: Record<string, unknown> }[],
  keepalive = false,
): Promise<void> {
  const prefix = `projects/${firebaseConfig.projectId}/databases/(default)/documents/${collectionPath}`;
  const body = JSON.stringify({
    writes: docs.map((d) => ({
      update: { name: `${prefix}/${d.id}`, fields: encodeFields(d.data) },
      currentDocument: { exists: false },
    })),
  });
  const res = await fetch(`${root()}:commit?key=${firebaseConfig.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive,
  });
  if (!res.ok) throw new Error(`Firestore commit ${res.status}`);
}
