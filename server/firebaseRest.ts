import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

const PROJECT_ID = firebaseConfig.projectId;
const DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const API_KEY = firebaseConfig.apiKey;
const BASE_DOC_ROOT = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
const REST_BASE = `https://firestore.googleapis.com/v1/${BASE_DOC_ROOT}`;

export type FirestoreRestValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } };

export interface FirestoreRestDoc {
  name: string;
  fields?: Record<string, FirestoreRestValue>;
  createTime?: string;
  updateTime?: string;
}

export function encodeFirestoreValue(val: unknown): FirestoreRestValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { doubleValue: 0 };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(encodeFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreRestValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function encodeFirestoreFields(
  obj: Record<string, unknown>
): Record<string, FirestoreRestValue> {
  const fields: Record<string, FirestoreRestValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = encodeFirestoreValue(v);
    }
  }
  return fields;
}

export function decodeFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val) return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return val.stringValue;
  if ('timestampValue' in val) return Date.parse(val.timestampValue);
  if ('arrayValue' in val) {
    return (val.arrayValue.values ?? []).map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

export function decodeFirestoreDoc(doc: FirestoreRestDoc): {
  id: string;
  data: Record<string, unknown>;
} {
  const segments = doc.name.split('/');
  const id = segments[segments.length - 1] ?? '';
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    data[k] = decodeFirestoreValue(v);
  }
  return { id, data };
}

function buildHeaders(idToken?: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

export async function restGetDoc(
  collectionPath: string,
  docId: string,
  idToken?: string
): Promise<{ id: string; data: Record<string, unknown> } | null> {
  const url = `${REST_BASE}/${encodeURIComponent(collectionPath)}/${encodeURIComponent(docId)}?key=${encodeURIComponent(API_KEY)}`;
  const res = await fetch(url, { headers: buildHeaders(idToken) });
  if (res.status === 404 || res.status === 403) {
    if (res.status === 403) {
      const txt = await res.text();
      if (!idToken) return null;
      throw new Error(`Firestore GET denied (${collectionPath}/${docId}): ${txt}`);
    }
    return null;
  }
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Firestore GET failed (${res.status}): ${txt}`);
  }
  const doc = (await res.json()) as FirestoreRestDoc;
  return decodeFirestoreDoc(doc);
}

export async function restQueryByField(
  collectionId: string,
  fieldPath: string,
  value: string,
  idToken: string
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const url = `${REST_BASE}:runQuery?key=${encodeURIComponent(API_KEY)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(idToken),
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: {
          fieldFilter: {
            field: { fieldPath },
            op: 'EQUAL',
            value: { stringValue: value },
          },
        },
        limit: 2000,
      },
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    console.error(`[Firestore REST Query Error] ${collectionId} (${fieldPath}=${value}):`, res.status, txt);
    throw new Error(`Firestore runQuery failed (${res.status}): ${txt}`);
  }
  const rows = (await res.json()) as Array<{ document?: FirestoreRestDoc }>;
  const out: Array<{ id: string; data: Record<string, unknown> }> = [];
  for (const r of rows) {
    if (r.document) {
      out.push(decodeFirestoreDoc(r.document));
    }
  }
  return out;
}

export interface RestCommitWrite {
  collection: string;
  docId: string;
  fields: Record<string, unknown>;
  updateMaskPaths?: string[];
  serverTimestampFields?: string[];
}

export async function restBatchCommit(
  writes: RestCommitWrite[],
  idToken: string
): Promise<void> {
  const chunkSize = 150;
  const url = `${REST_BASE}:commit?key=${encodeURIComponent(API_KEY)}`;

  for (let i = 0; i < writes.length; i += chunkSize) {
    const chunk = writes.slice(i, i + chunkSize);
    const bodyWrites = chunk.map((w) => {
      const name = `${BASE_DOC_ROOT}/${w.collection}/${w.docId}`;
      const encodedFields = encodeFirestoreFields(w.fields);
      const updateTransforms = (w.serverTimestampFields ?? []).map((fieldPath) => ({
        fieldPath,
        setToServerValue: 'REQUEST_TIME',
      }));
      return {
        update: {
          name,
          fields: encodedFields,
        },
        ...(w.updateMaskPaths && w.updateMaskPaths.length > 0
          ? { updateMask: { fieldPaths: w.updateMaskPaths } }
          : {}),
        ...(updateTransforms.length > 0 ? { updateTransforms } : {}),
      };
    });

    const res = await fetch(url, {
      method: 'POST',
      headers: buildHeaders(idToken),
      body: JSON.stringify({ writes: bodyWrites }),
    });
    if (!res.ok) {
      const txt = await res.text();
      console.error(
        `[Firestore REST Commit Error] chunk=${i / chunkSize + 1}, writes=${chunk.length}, status=${res.status}:`,
        txt
      );
      throw new Error(`Firestore commit failed (${res.status}): ${txt}`);
    }
  }
}
