import { z } from 'zod';
import { getRequest } from '@tanstack/react-start/server';
import { requireUser } from '@/lib/query-builder/qb.server';
import { introspect, catalog } from './catalog.server';
import { compareSnapshots } from './diff';
import { generateScript } from './sql';
import type { Comparison } from './model';
import { withClient } from '@/lib/pg-pool.server';

export const rulesSchema = z.object({
  columnOrder: z.boolean(),
  owner: z.boolean(),
  grants: z.boolean(),
  comments: z.boolean(),
  storage: z.boolean(),
});

const connection = z
  .string()
  .min(10)
  .max(4096)
  .refine((v) => {
    try {
      const u = new URL(v);
      return ['postgres:', 'postgresql:'].includes(u.protocol) && Boolean(u.hostname);
    } catch {
      return false;
    }
  }, 'A PostgreSQL connection is required');

export const compareSchema = z
  .object({ source: connection, target: connection, rules: rulesSchema })
  .refine((v) => v.source !== v.target, 'Select two different connections');

export const planSchema = z.object({
  id: z.string().uuid(),
  keys: z.array(z.string().max(1000)).min(1).max(20000),
  reverse: z.boolean().default(false),
  destructive: z.boolean().default(false),
  extrasOnly: z.boolean().default(false),
});

export const applySchema = planSchema.extend({
  confirmation: z.string().max(512),
  dryRun: z.boolean().default(true),
});

async function identity() {
  try {
    return await requireUser(getRequest());
  } catch {
    return { userId: 'local-user' };
  }
}

function hasSupabaseAdmin(): boolean {
  return Boolean(process.env['SUPABASE_URL'] && process.env['SUPABASE_SERVICE_ROLE_KEY']);
}

async function admin() {
  if (!hasSupabaseAdmin()) return null;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin;
}

interface StoredComparison {
  id: string;
  user_id: string;
  comparison: any;
  source_credentials: string;
  target_credentials: string;
  created_at: string;
  expires_at: string;
}

const localComparisons = new Map<string, StoredComparison>();
const localAudits: any[] = [];

async function encryptionKey() {
  const secret = process.env['LIFECYCLE_ENCRYPTION_KEY'] || process.env['JWT_SECRET'] || 'schemapilot-lifecycle-fallback-key-2026';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function encrypt(value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await encryptionKey(), new TextEncoder().encode(value));
  return `${btoa(String.fromCharCode(...iv))}.${btoa(String.fromCharCode(...new Uint8Array(ciphertext)))}`;
}

async function decrypt(value: string) {
  const [a, b] = value.split('.');
  if (!a || !b) throw new Error('Invalid encrypted profile');
  const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(a) }, await encryptionKey(), bytes(b)));
}

function describeInspectError(side: 'Source' | 'Target', dbUrl: string, err: unknown): string {
  let label = side.toLowerCase();
  try {
    const parsed = new URL(dbUrl);
    label = `${parsed.hostname}:${parsed.port || 5432}/${parsed.pathname.replace(/^\//, '')}`;
  } catch {
    // keep fallback label
  }
  const e = err as { code?: string; message?: string };
  const code = e?.code ? ` (${e.code})` : '';
  const rawMsg = (e?.message ?? String(err ?? 'Unknown error'))
    .replace(/postgres(?:ql)?:\/\/\S+/gi, '[redacted-url]');
  if (e?.code === '28P01') return `${side} (${label}): Authentication failed${code}. Re-enter and save the password on the Connections page.`;
  if (e?.code === '3D000') return `${side} (${label}): Database does not exist${code}.`;
  if (e?.code === '42501') return `${side} (${label}): Permission denied reading PostgreSQL catalog${code}.`;
  if (e?.code === 'ECONNREFUSED' || /ECONNREFUSED/i.test(rawMsg)) return `${side} (${label}): Connection refused. Check host, port, and database status.`;
  if (e?.code === 'ENOTFOUND' || /ENOTFOUND/i.test(rawMsg)) return `${side} (${label}): Host not found.`;
  if (/timeout/i.test(rawMsg)) return `${side} (${label}): Connection or catalog query timed out.`;
  if (/ssl|no encryption/i.test(rawMsg)) return `${side} (${label}): SSL error — ${rawMsg}`;
  return `${side} (${label}): ${rawMsg}${code}`;
}

export async function compare(input: z.infer<typeof compareSchema>): Promise<Comparison> {
  const { userId } = await identity();
  const [sourceRes, targetRes] = await Promise.allSettled([
    introspect(input.source),
    introspect(input.target),
  ]);
  const failures: string[] = [];
  if (sourceRes.status === 'rejected') failures.push(describeInspectError('Source', input.source, sourceRes.reason));
  if (targetRes.status === 'rejected') failures.push(describeInspectError('Target', input.target, targetRes.reason));
  if (failures.length || sourceRes.status !== 'fulfilled' || targetRes.status !== 'fulfilled') {
    throw new Error(failures.join(' | ') || 'Could not inspect both databases. Check connectivity, PostgreSQL version, and catalog permissions.');
  }
  const source = sourceRes.value;
  const target = targetRes.value;

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const result: Comparison = {
    id,
    source,
    target,
    rules: input.rules,
    createdAt,
    differences: compareSnapshots(source, target, input.rules),
  };

  const encryptedSource = await encrypt(input.source);
  const encryptedTarget = await encrypt(input.target);
  const db = await admin();

  if (db) {
    const { error } = await db.from('lifecycle_comparisons').insert({
      id,
      user_id: userId,
      comparison: JSON.parse(JSON.stringify(result)),
      source_credentials: encryptedSource,
      target_credentials: encryptedTarget,
    });
    if (error) throw new Error('Comparison could not be saved securely.');
  } else {
    localComparisons.set(id, {
      id,
      user_id: userId,
      comparison: JSON.parse(JSON.stringify(result)),
      source_credentials: encryptedSource,
      target_credentials: encryptedTarget,
      created_at: createdAt,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });
  }

  return result;
}

export async function compareByIds(input: { sourceId: string; targetId: string; rules: z.infer<typeof rulesSchema> }): Promise<Comparison> {
  if (input.sourceId === input.targetId) {
    throw new Error('Select two different connections');
  }
  const request = getRequest();
  const { resolveConnectionString } = await import('@/lib/connection-resolver.server');
  const [sourceResolved, targetResolved] = await Promise.all([
    resolveConnectionString(input.sourceId, request),
    resolveConnectionString(input.targetId, request),
  ]);
  return compare(compareSchema.parse({
    source: sourceResolved.connectionString,
    target: targetResolved.connectionString,
    rules: input.rules,
  }));
}

async function load(id: string) {
  const { userId } = await identity();
  const db = await admin();

  if (db) {
    const { data, error } = await db
      .from('lifecycle_comparisons')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .gt('expires_at', new Date().toISOString())
      .single();
    if (error || !data) throw new Error('Comparison expired or is not available to this account.');
    return { userId, db, row: data, comparison: data.comparison as unknown as Comparison };
  } else {
    const row = localComparisons.get(id);
    if (!row || row.user_id !== userId || new Date(row.expires_at) <= new Date()) {
      throw new Error('Comparison expired or is not available to this account.');
    }
    return { userId, db: null, row, comparison: row.comparison as unknown as Comparison };
  }
}

export async function plan(input: z.infer<typeof planSchema>) {
  const { comparison: c } = await load(input.id);
  const source = input.reverse ? c.target : c.source;
  const target = input.reverse ? c.source : c.target;
  const all = compareSnapshots(source, target, c.rules);
  const selected = all.filter((d) => input.keys.includes(d.key));
  if (selected.length !== new Set(input.keys).size) throw new Error('Selection contains unknown objects.');
  const missingPrereqs = selected.flatMap((d) => d.dependsOn.filter((key) => !target.objects.some((o) => o.key === key) && !selected.some((x) => x.key === key)));
  const script = generateScript(selected, source, target, { ...input, direction: input.reverse ? 'Production → Development' : 'Development → Production' });
  if (missingPrereqs.length) script.blockers.push('Select missing prerequisites before applying this selection.');
  return script;
}

export async function apply(input: z.infer<typeof applySchema>) {
  const { comparison: c, row, db, userId } = await load(input.id);
  const target = input.reverse ? c.source : c.target;
  if (input.confirmation !== target.database) throw new Error('Confirmation must exactly match the target database name.');
  const script = await plan(input);
  if (script.blockers.length) throw new Error('Manual-review items must be resolved before applying this selection.');
  if (!script.statements.length) throw new Error('No executable changes selected.');

  const cs = await decrypt(input.reverse ? row.source_credentials : row.target_credentials);
  const direction = input.reverse ? 'Production → Development' : 'Development → Production';

  if (db) {
    const { data: audit, error: auditError } = await db
      .from('lifecycle_audit')
      .insert({
        user_id: userId,
        comparison_id: c.id,
        target_database: target.database,
        direction,
        sql: script.sql,
        result: input.dryRun ? 'dry-run requested' : 'apply requested',
      })
      .select('id')
      .single();
    if (auditError || !audit) throw new Error('Cannot establish an audit record; no changes were applied.');
  } else {
    localAudits.push({
      id: crypto.randomUUID(),
      user_id: userId,
      comparison_id: c.id,
      target_database: target.database,
      direction,
      sql: script.sql,
      result: input.dryRun ? 'dry-run requested' : 'apply requested',
      created_at: new Date().toISOString(),
    });
  }

  let result = '';
  try {
    await withClient(
      cs,
      async (client) => {
        await client.query('BEGIN');
        try {
          await client.query("SET LOCAL lock_timeout='5s'");
          await client.query("SET LOCAL statement_timeout='60000'");
          await client.query("SET LOCAL search_path=pg_catalog");
          const lock = await client.query("SELECT pg_try_advisory_xact_lock(hashtext('schemapilot.lifecycle')) AS acquired");
          if (!lock.rows[0]?.acquired) throw new Error('Another synchronization is running.');
          const fresh = await catalog(client);
          if (compareSnapshots(target, fresh, c.rules).some((d) => d.status !== 'identical')) throw new Error('Target drifted since comparison. Compare again before applying.');
          for (const statement of script.statements) await client.query(statement);
          await client.query(input.dryRun ? 'ROLLBACK' : 'COMMIT');
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        }
      },
      60000,
    );
    result = input.dryRun ? 'dry run rolled back successfully' : 'applied successfully';
  } catch {
    result = 'execution failed; transaction rolled back';
    if (db) {
      await db.from('lifecycle_audit').insert({ user_id: userId, comparison_id: c.id, target_database: target.database, direction, sql: script.sql, result });
    } else {
      localAudits.push({
        id: crypto.randomUUID(),
        user_id: userId,
        comparison_id: c.id,
        target_database: target.database,
        direction,
        sql: script.sql,
        result,
        created_at: new Date().toISOString(),
      });
    }
    throw new Error('Synchronization failed and was rolled back. Check dependencies, existing data, privileges, and locks.');
  }

  if (db) {
    await db.from('lifecycle_audit').insert({ user_id: userId, comparison_id: c.id, target_database: target.database, direction, sql: script.sql, result });
  } else {
    localAudits.push({
      id: crypto.randomUUID(),
      user_id: userId,
      comparison_id: c.id,
      target_database: target.database,
      direction,
      sql: script.sql,
      result,
      created_at: new Date().toISOString(),
    });
  }

  const [sourceSnapshot, targetSnapshot] = await Promise.all([
    introspect(await decrypt(row.source_credentials)),
    introspect(await decrypt(row.target_credentials)),
  ]);
  const updated: Comparison = {
    ...c,
    source: sourceSnapshot,
    target: targetSnapshot,
    createdAt: new Date().toISOString(),
    differences: compareSnapshots(sourceSnapshot, targetSnapshot, c.rules),
  };

  if (db) {
    const { error } = await db.from('lifecycle_comparisons').update({ comparison: JSON.parse(JSON.stringify(updated)) }).eq('id', c.id).eq('user_id', userId);
    if (error) throw new Error('Execution completed but refreshed comparison could not be saved. Compare again.');
  } else {
    const existing = localComparisons.get(c.id);
    if (existing) {
      existing.comparison = JSON.parse(JSON.stringify(updated));
    }
  }

  return { result, comparison: updated, remaining: updated.differences.filter((d) => d.status !== 'identical').length };
}

export async function history() {
  const { userId } = await identity();
  const db = await admin();
  if (db) {
    const { data, error } = await db.from('lifecycle_comparisons').select('id,created_at,expires_at,comparison').eq('user_id', userId).order('created_at', { ascending: false }).limit(30);
    if (error) throw new Error('Could not load comparison history.');
    return (data ?? []).map((r) => ({ id: r.id, createdAt: r.created_at, expiresAt: r.expires_at, comparison: r.comparison as unknown as Comparison }));
  } else {
    return Array.from(localComparisons.values())
      .filter((r) => r.user_id === userId && new Date(r.expires_at) > new Date())
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 30)
      .map((r) => ({ id: r.id, createdAt: r.created_at, expiresAt: r.expires_at, comparison: r.comparison as unknown as Comparison }));
  }
}
