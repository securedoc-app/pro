/**
 * Contratos puros de SecureDoc Next.
 * Sin Firebase, sin red, sin DOM. La Etapa 1 los conecta a adaptadores.
 */

export const PUBLIC_ALLOWLIST = new Set([
  'manifest.public.json', 'src/index.html', 'schema.public.json',
  'checksums.json', 'LICENSE', 'NOTICE',
]);

export function releaseRefs({ authorId, slug, releaseId, appVersion }) {
  if (!authorId || !slug || !releaseId) throw new Error('releaseId, authorId y slug son obligatorios');
  if (!/^[a-z0-9-]+$/.test(authorId) || !/^[a-z0-9-]+$/.test(slug)) throw new Error('authorId o slug inválido');
  if (!/^rel_[A-Za-z0-9]+$/.test(releaseId)) throw new Error('releaseId inválido');
  if (!Number.isInteger(appVersion) || appVersion < 1) throw new Error('appVersion inválido');
  return {
    privateTag: `app/${slug}/${releaseId}`,
    publicTag: `catalog/${authorId}/${slug}/${releaseId}`,
    publicPath: `catalog/${authorId}/${slug}/${releaseId}`,
  };
}

export function isPublicPathAllowed(path) {
  if (typeof path !== 'string' || path.startsWith('/') || path.includes('..') || path.startsWith('.git/')) return false;
  if (PUBLIC_ALLOWLIST.has(path)) return true;
  return /^dependencies\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\/lib\.js$/.test(path);
}

export function assertNoPrivateContent(text) {
  const value = String(text || '');
  if (/(gh[pousr]_|github_pat_|BEGIN [A-Z ]*PRIVATE KEY|sk-[A-Za-z0-9]{20,})/.test(value)) throw new Error('Export bloqueado: posible secreto');
  if (/(prompts\/|changes\/|workspace\/|spec\/current\.json)/.test(value)) throw new Error('Export bloqueado: ruta privada');
  if (/(\[CONTEXTO PRIVADO\]|SECRETO_PROMPT)/i.test(value)) throw new Error('Export bloqueado: contenido privado');
  return true;
}

export function assertPublicExport(files) {
  const paths = Object.keys(files || {});
  const blocked = paths.filter((path) => !isPublicPathAllowed(path));
  if (blocked.length) throw new Error('Export bloqueado: ' + blocked.join(', '));
  for (const required of ['manifest.public.json', 'src/index.html', 'schema.public.json', 'checksums.json', 'LICENSE', 'NOTICE']) {
    if (!files[required]) throw new Error('Falta archivo público: ' + required);
  }
  for (const [path, content] of Object.entries(files)) {
    if (path !== 'checksums.json' && /\.(html|json|md|txt|js|css)$/.test(path)) assertNoPrivateContent(content);
  }
  let checksums;
  try { checksums = JSON.parse(files['checksums.json']); } catch (e) { throw new Error('checksums.json inválido'); }
  for (const path of paths) {
    if (path === 'checksums.json') continue;
    if (!checksums[path] || !/^[a-f0-9]{64}$/i.test(checksums[path].sha256 || '') || !(checksums[path].size > 0)) throw new Error('Falta checksum/tamaño de ' + path);
  }
  return paths;
}

export function isWorkspacePathAllowed(appId, path) {
  if (typeof path !== 'string' || path.startsWith('/') || path.includes('..') || path.startsWith('.git/')) return false;
  return path === `apps/${appId}` || path.startsWith(`apps/${appId}/`);
}

export const MIGRATION_OPS = new Set([
  'add-field', 'rename-field', 'delete-field', 'change-type', 'backfill',
  'create-index', 'create-collection', 'delete-collection', 'rekey',
]);

const STEP_FIELDS = {
  'add-field': ['field', 'type'], 'rename-field': ['from', 'to'], 'delete-field': ['field'],
  'change-type': ['field', 'type'], 'backfill': ['where', 'set'], 'create-index': ['fields'],
  'create-collection': [], 'delete-collection': [], 'rekey': ['field', 'keyRef'],
};

function assertStep(step, inverse = false) {
  if (!step || !MIGRATION_OPS.has(step.kind)) throw new Error('Operación no soportada: ' + (step && step.kind));
  if (!step.id || !step.idempotencyKey || !step.collection) throw new Error('Paso sin id, collection o idempotencyKey');
  for (const field of STEP_FIELDS[step.kind]) if (!step[field]) throw new Error('Falta ' + field + ' en ' + step.kind);
  if (step.kind === 'delete-collection' && step.ifEmpty !== true) throw new Error('delete-collection exige ifEmpty:true');
  if (!inverse && step.inverse) assertStep(step.inverse, true);
  if (!inverse && (step.kind === 'delete-field' || step.kind === 'delete-collection' || step.kind === 'change-type') && !step.inverse && !step.backup) {
    throw new Error('Paso destructivo sin inverse; requiere backup explícito');
  }
  return true;
}

export function assertMigrationStep(step) { return assertStep(step); }

export function assertMigrationDescriptor(desc) {
  if (!desc || !desc.migrationId || !desc.appId || !desc.mode || !desc.lease || !Number.isInteger(desc.from) || !Number.isInteger(desc.to)) throw new Error('Descriptor incompleto');
  if (desc.to <= desc.from) throw new Error('Versión destino inválida');
  if (!Array.isArray(desc.steps) || !desc.steps.length) throw new Error('Sin pasos');
  if ('inverse' in desc) throw new Error('Inverse global no soportado; va por paso');
  desc.steps.forEach((step) => assertStep(step));
  if (desc.backup && desc.backup.required !== true) throw new Error('Backup inválido');
  return true;
}

export function rollbackDecision({ codeSchema, dataSchema, hasInverse, hasBackup, migrationState }) {
  if (codeSchema !== dataSchema) return { allowed: false, mode: 'blocked', reason: 'schema incompatible' };
  if (migrationState === 'incompatible' || migrationState === 'failed') {
    return hasBackup ? { allowed: true, mode: 'restore' } : { allowed: false, mode: 'blocked', reason: 'migración no aprobada' };
  }
  if (hasInverse) return { allowed: true, mode: 'inverse' };
  if (hasBackup) return { allowed: true, mode: 'restore' };
  return { allowed: false, mode: 'blocked', reason: 'sin inverse ni backup' };
}

export const OUTBOX_STATES = new Set(['pending', 'processing', 'done', 'orphan', 'dead']);

export function outboxTransition(current, event, { fencingToken, expectedFence } = {}) {
  if (!OUTBOX_STATES.has(current)) throw new Error('Estado de outbox inválido');
  const allowed = {
    pending: ['claim'], processing: ['complete', 'orphan', 'dead', 'retry'],
    orphan: ['retry', 'dead'], dead: ['retry'], done: [],
  };
  if (!allowed[current].includes(event)) throw new Error('Transición ilegal: ' + current + ' → ' + event);
  if (event === 'claim' && (!fencingToken || fencingToken <= expectedFence)) throw new Error('fencing token inválido');
  if (event !== 'claim' && ['complete', 'orphan', 'dead', 'retry'].includes(event) && (!fencingToken || fencingToken !== expectedFence)) throw new Error('fencing token inválido');
  if (event === 'claim') return 'processing';
  if (event === 'complete') return 'done';
  if (event === 'orphan') return 'orphan';
  if (event === 'dead') return 'dead';
  if (event === 'retry') return 'pending';
  throw new Error('Evento de outbox inválido: ' + event);
}

export const CHANGE_TRANSITIONS = {
  intent: ['baseline', 'rejected'], baseline: ['proposal', 'stale', 'rejected'], stale: ['baseline', 'rejected'],
  proposal: ['validated', 'rejected'], validated: ['accepted', 'migration_required', 'rejected'],
  migration_required: ['migrating', 'rejected'], migrating: ['validated', 'rejected'],
  accepted: ['releasing'], rejected: [], releasing: ['released', 'release_failed'],
  released: [], release_failed: ['orphan', 'releasing'], orphan: ['releasing', 'rejected'],
};

export function assertChangeTransition(from, to) {
  if (!(CHANGE_TRANSITIONS[from] || []).includes(to)) throw new Error('Transición de cambio ilegal: ' + from + ' → ' + to);
  return true;
}

export const FILES_BROKER_METHODS = ['repos', 'list', 'raw', 'upload', 'copy', 'expire', 'share', 'remove'];

export function assertFilesBroker(client) {
  if (!client || typeof client !== 'object') throw new Error('FilesBrokerClient ausente');
  for (const method of FILES_BROKER_METHODS) if (typeof client[method] !== 'function') throw new Error('Falta FilesBrokerClient.' + method);
  if ('token' in client) throw new Error('FilesBrokerClient no debe exponer token');
  return true;
}
