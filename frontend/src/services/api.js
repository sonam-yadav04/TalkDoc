const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function buildWorkspaceHeaders(workspace, extra = {}) {
  const headers = { ...extra };
  if (workspace?.workspaceId && workspace?.token) {
    headers['x-workspace-id'] = workspace.workspaceId;
    headers['x-workspace-token'] = workspace.token;
  }
  return headers;
}

async function parseResponse(response) {
  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const code = data?.error?.code || 'REQUEST_FAILED';
    const message =
      data?.error?.message || `Request failed with status ${response.status}.`;
    throw new ApiError(response.status, code, message);
  }

  return data;
}

export async function checkHealth() {
  const res = await fetch(`${API_BASE}/api/health`);
  return parseResponse(res);
}

export async function uploadDocuments(files, workspace) {
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }

  const res = await fetch(`${API_BASE}/api/documents/upload`, {
    method: 'POST',
    headers: buildWorkspaceHeaders(workspace),
    body: formData,
  });

  return parseResponse(res);
}

export async function listDocuments(workspace) {
  const res = await fetch(`${API_BASE}/api/documents`, {
    method: 'GET',
    headers: buildWorkspaceHeaders(workspace),
  });

  return parseResponse(res);
}

export async function deleteDocument(docId, workspace) {
  const res = await fetch(
    `${API_BASE}/api/documents/${encodeURIComponent(docId)}`,
    {
      method: 'DELETE',
      headers: buildWorkspaceHeaders(workspace),
    }
  );

  return parseResponse(res);
}

export async function askQuestion(question, workspace) {
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: buildWorkspaceHeaders(workspace, {
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify({ question }),
  });

  return parseResponse(res);
}

export async function deleteWorkspace(workspace) {
  const res = await fetch(`${API_BASE}/api/workspace`, {
    method: 'DELETE',
    headers: buildWorkspaceHeaders(workspace),
  });

  return parseResponse(res);
}
