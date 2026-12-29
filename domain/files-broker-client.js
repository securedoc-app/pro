/**
 * Cliente del broker de Archivos. No contiene ni acepta un PAT.
 * Se autentica con un ID token de Firebase y habla con /v1/files/*.
 */
export class FilesBrokerClient {
  #baseUrl;
  #getIdToken;
  #fetch;

  constructor({ baseUrl, getIdToken, fetchImpl = fetch }) {
    if (!baseUrl) throw new Error('baseUrl del broker obligatorio');
    if (typeof getIdToken !== 'function') throw new Error('getIdToken obligatorio');
    this.#baseUrl = String(baseUrl).replace(/\/$/, '');
    this.#getIdToken = getIdToken;
    this.#fetch = fetchImpl;
  }

  async #request(path, options = {}) {
    const token = await this.#getIdToken();
    if (!token) throw new Error('Sesión de Firebase requerida');
    const headers = { ...(options.headers || {}), Authorization: 'Bearer ' + token };
    if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    const response = await this.#fetch(this.#baseUrl + path, { ...options, headers });
    if (!response.ok) {
      let detail = '';
      try { detail = (await response.json()).error || ''; } catch (e) { /* noop */ }
      throw new Error('Broker ' + response.status + (detail ? ': ' + detail : ''));
    }
    return response.status === 204 ? null : response.json();
  }

  repos() { return this.#request('/v1/files/repos'); }
  list(repo, folder = '') { return this.#request(`/v1/files/${encodeURIComponent(repo)}/list?folder=${encodeURIComponent(folder)}`); }
  raw(repo, path) { return this.#request(`/v1/files/${encodeURIComponent(repo)}/raw?path=${encodeURIComponent(path)}`); }
  upload(repo, path, content, message) { return this.#request(`/v1/files/${encodeURIComponent(repo)}/upload`, { method: 'POST', body: JSON.stringify({ path, content, message }) }); }
  copy(repo, from, to, message) { return this.#request(`/v1/files/${encodeURIComponent(repo)}/copy`, { method: 'POST', body: JSON.stringify({ from, to, message }) }); }
  expire(repo, path, expiresAt) { return this.#request(`/v1/files/${encodeURIComponent(repo)}/expire`, { method: 'POST', body: JSON.stringify({ path, expiresAt }) }); }
  share(repo, path) { return this.#request(`/v1/files/${encodeURIComponent(repo)}/share`, { method: 'POST', body: JSON.stringify({ path }) }); }
  remove(repo, path) { return this.#request(`/v1/files/${encodeURIComponent(repo)}/item?path=${encodeURIComponent(path)}`, { method: 'DELETE' }); }
}
