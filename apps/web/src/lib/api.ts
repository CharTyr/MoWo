const BASE = '/v1';

function getCsrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)(?:__Host-)?mowo_csrf=([^;]*)/);
  return match?.[1] ?? '';
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> ?? {}),
  };

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(init.method ?? '')) {
    headers['X-CSRF-Token'] = getCsrfToken();
  }

  const res = await fetch(`${BASE}${path}`, { ...init, headers, credentials: 'include' });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new ApiError(res.status, body.error ?? 'Request failed', body);
  }

  return res.json();
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ── Room endpoints ──

export async function fetchRoomByHandle(handle: string) {
  return request<{
    room: Record<string, unknown>;
    owner: Record<string, unknown>;
    presenceSummary: { visitorCount: number; isOwnerOnline: boolean };
  }>(`/rooms/by-handle/${encodeURIComponent(handle)}`);
}

export async function fetchRoom(roomId: string, view: 'published' | 'draft' = 'published') {
  return request<{ room: Record<string, unknown> }>(`/rooms/${roomId}?view=${view}`);
}

export async function saveDraft(roomId: string, baseRevision: number, snapshot: unknown) {
  return request<{ revision: number; snapshot: unknown }>(`/rooms/${roomId}/draft`, {
    method: 'PUT',
    body: JSON.stringify({ baseRevision, snapshot }),
  });
}

export async function publishRoom(roomId: string, baseRevision: number, thumbnailUrl?: string) {
  return request<{ versionNo: number }>(`/rooms/${roomId}/publish`, {
    method: 'POST',
    body: JSON.stringify({ baseRevision, thumbnailUrl }),
  });
}

export async function updateRoomMetadata(roomId: string, data: Record<string, unknown>) {
  return request<{ ok: boolean }>(`/rooms/${roomId}/metadata`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// ── Asset endpoints ──

export async function createUploadRequest(roomId: string, filename: string, mimeType: string) {
  return request<{ assetId: string; uploadUrl: string; expiresIn: number }>('/assets/upload-requests', {
    method: 'POST',
    body: JSON.stringify({ roomId, filename, mimeType }),
  });
}

export async function completeUpload(assetId: string, meta: { sizeBytes?: number; width?: number; height?: number }) {
  return request<{ ok: boolean; url: string }>(`/assets/${assetId}/complete`, {
    method: 'POST',
    body: JSON.stringify(meta),
  });
}

// ── Auth endpoints ──

export async function checkSession() {
  return request<{ user: Record<string, unknown> }>('/auth/session');
}

export async function login(handle: string, password: string) {
  return request<{ user: Record<string, unknown> }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ handle, password }),
  });
}

export async function register(data: { handle: string; email: string; password: string; displayName: string }) {
  return request<{ user: Record<string, unknown>; roomId: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function logout() {
  return request<{ ok: boolean }>('/auth/logout', { method: 'POST' });
}

// ── Avatar endpoints ──

export async function saveAvatar(avatar: unknown) {
  return request<{ avatar: unknown; avatarPngUrl: string | null }>('/users/me/avatar', {
    method: 'PUT',
    body: JSON.stringify(avatar),
  });
}

export async function fetchAvatar(userId: string) {
  return request<{ avatar: unknown; avatarPngUrl: string | null }>(`/users/${userId}/avatar`);
}
