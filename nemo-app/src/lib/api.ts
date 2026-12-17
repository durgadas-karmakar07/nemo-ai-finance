import { File, UploadType } from 'expo-file-system';
import { API_URL } from './config';
import { supabase } from './supabase';

export class ApiError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

async function token() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? '';
}

const OFFLINE = "Nemo can't reach the server right now. Check your internet and try again.";

export async function post<T>(path: string, body: unknown, timeoutMs = 60000): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(API_URL + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(json.error || 'Something went wrong. Please try again.', json.code);
    return json as T;
  } catch (e: any) {
    if (e instanceof ApiError) throw e;
    if (e?.name === 'AbortError') throw new ApiError('That took too long. Please try again.', 'timeout');
    throw new ApiError(OFFLINE, 'offline');
  } finally {
    clearTimeout(t);
  }
}

/** Streams a local file to the server as the raw request body. */
export async function upload<T>(path: string, uri: string, mime: string, headers: Record<string, string> = {}, onProgress?: (p: number) => void): Promise<T> {
  try {
    const file = new File(uri);
    const task = file.createUploadTask(API_URL + path, {
      httpMethod: 'POST',
      uploadType: UploadType.BINARY_CONTENT,
      headers: { 'Content-Type': mime, Authorization: `Bearer ${await token()}`, ...headers },
      onProgress: (d: any) => {
        if (onProgress && d?.totalBytes) onProgress(d.bytesSent / d.totalBytes);
      },
    } as any);
    const res = await task.uploadAsync();
    let json: any = {};
    try {
      json = JSON.parse(res.body);
    } catch {}
    if (res.status < 200 || res.status >= 300) throw new ApiError(json.error || 'Upload failed. Please try again.', json.code);
    return json as T;
  } catch (e: any) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(OFFLINE, 'offline');
  }
}
