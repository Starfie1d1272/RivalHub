import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { postgresConnection } from "../../src/db/postgres-connection";
import { resolveCanonicalUserId } from "../../src/lib/identity/canonical";
import { normalizeEmail } from "../../src/lib/utils/email";

export type SourceAuthUser = {
  id: string;
  email: string | null;
  encrypted_password: string | null;
  email_confirmed_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  deleted: boolean;
  banned: boolean;
};

type BusinessUser = {
  id: string;
  auth_id: string | null;
  email: string;
  status: "active" | "merged";
  merged_into_user_id: string | null;
};

type Identity = {
  user_id: string;
  kind: "auth" | "email";
  provider: string;
  provider_subject: string;
  normalized_value: string | null;
  status: "active" | "revoked" | "retired";
};

export type OwnerSnapshot = {
  users: BusinessUser[];
  identities: Identity[];
};

type Credential = {
  id: string;
  email: string;
  password_hash: string | null;
  user_id: string | null;
  email_confirmed_at: string | null;
  status: "active" | "revoked";
};

const TOMBSTONE_DOMAIN = "auth-migration.invalid";

class MigrationError extends Error {}

function databaseUrl(value: string | undefined, label: string): URL {
  const url = URL.parse(value?.trim() ?? "");
  if (
    !url?.hostname ||
    url.hostname.includes("%") ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.hash ||
    [...url.searchParams.keys()].some(
      (key) => !["sslmode", "pgbouncer", "application_name"].includes(key),
    )
  ) {
    throw new MigrationError(`${label} must be a PostgreSQL URL without connection overrides.`);
  }
  return url;
}

export function requireAuthMigrationTarget(value: string | undefined): URL {
  const url = databaseUrl(value, "DATABASE_URL");
  const host = url.hostname.toLowerCase().replace(/\.+$/, "");
  if (/(^|\.)supabase\.(co|com)$/.test(host))
    throw new MigrationError("Auth migration target cannot be a hosted Supabase database.");
  return url;
}

function databaseEndpoint(url: URL) {
  const host = url.hostname.toLowerCase().replace(/\.+$/, "");
  return JSON.stringify([host, url.port || "5432", decodeURIComponent(url.pathname)]);
}

export function planAuthMigration(
  source: readonly SourceAuthUser[],
  owners: OwnerSnapshot,
  canonicalIds: ReadonlyMap<string, string>,
) {
  const emails = new Set<string>();
  const ids = new Set<string>();
  const usersByEmail = indexBy(owners.users, (user) => normalizeEmail(user.email));
  const usersByAuthId = indexBy(owners.users, (user) => user.auth_id);
  const identitiesBySubject = indexBy(owners.identities, (identity) =>
    identity.provider === "supabase_auth" ? identity.provider_subject : null,
  );
  const emailsByIdentity = indexBy(owners.identities, (identity) =>
    identity.kind === "email" && identity.status === "active" ? identity.normalized_value : null,
  );
  const summary = {
    source: source.length,
    bound: 0,
    unbound: 0,
    confirmed: 0,
    unconfirmed: 0,
    withPassword: 0,
    withoutPassword: 0,
    unsupportedPasswordHash: 0,
    merged: 0,
    active: 0,
    revoked: 0,
    softDeleted: 0,
    banned: 0,
    noEmail: 0,
    withdrawnIdentity: 0,
    duplicateSource: 0,
    ambiguousOwner: 0,
  };

  const credentials = source.flatMap((row) => {
    const normalized = normalizeEmail(row.email ?? "");
    const hasEmail = normalized.includes("@") && !normalized.endsWith(`@${TOMBSTONE_DOMAIN}`);
    const email = hasEmail ? normalized : `${row.id}@${TOMBSTONE_DOMAIN}`;
    const passwordHash = row.encrypted_password || null;
    const status =
      row.deleted || row.banned || !hasEmail ? ("revoked" as const) : ("active" as const);

    const exactIdentities = identitiesBySubject.get(row.id) ?? [];
    const activeIdentities = exactIdentities.filter((identity) => identity.status === "active");
    const legacy = usersByAuthId.get(row.id) ?? [];
    const subjectCandidates = [
      ...legacy.map(({ id }) => id),
      ...(activeIdentities.length || legacy.length ? activeIdentities : exactIdentities).map(
        ({ user_id }) => user_id,
      ),
    ];
    const emailCandidates = hasEmail
      ? [
          ...(usersByEmail.get(email) ?? []).map(({ id }) => id),
          ...(emailsByIdentity.get(email) ?? []).map(({ user_id }) => user_id),
        ]
      : [];
    const candidates = [...subjectCandidates, ...emailCandidates];
    const canonical = new Set(candidates.map((id) => canonicalIds.get(id)));
    const owner = canonical.values().next().value ?? null;
    const ambiguous = canonical.size > 1 || canonical.has(undefined);
    const duplicate = ids.has(row.id) || emails.has(email);
    ids.add(row.id);
    emails.add(email);

    summary[status]++;
    summary[row.email_confirmed_at ? "confirmed" : "unconfirmed"]++;
    summary[passwordHash ? "withPassword" : "withoutPassword"]++;
    if (passwordHash && !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(passwordHash))
      summary.unsupportedPasswordHash++;
    if (row.deleted) summary.softDeleted++;
    if (row.banned) summary.banned++;
    if (!hasEmail) summary.noEmail++;
    if (!activeIdentities.length && exactIdentities.some(({ status }) => status === "revoked"))
      summary.withdrawnIdentity++;
    if (duplicate) summary.duplicateSource++;
    if (ambiguous) summary.ambiguousOwner++;
    if (duplicate || ambiguous) return [];

    summary[owner ? "bound" : "unbound"]++;
    if (owner && candidates.some((id) => id !== owner)) summary.merged++;
    return [
      {
        id: row.id,
        email,
        password_hash: passwordHash,
        user_id: owner,
        email_confirmed_at: row.email_confirmed_at,
        status,
        created_at: row.created_at,
        updated_at: row.updated_at,
      },
    ];
  });
  return { credentials, summary };
}

function indexBy<T>(rows: readonly T[], key: (row: T) => string | null): Map<string, T[]> {
  const index = new Map<string, T[]>();
  for (const row of rows) {
    const value = key(row);
    if (value === null) continue;
    const group = index.get(value);
    if (group) group.push(row);
    else index.set(value, [row]);
  }
  return index;
}

export function reconcileAuthCredentials(
  desired: readonly Credential[],
  existing: readonly Credential[],
) {
  const byId = new Map(existing.map((row) => [row.id, row]));
  const byEmail = new Map(existing.map((row) => [row.email, row]));
  const counts = { wouldInsert: 0, verified: 0, conflicts: 0 };
  for (const row of desired) {
    const bySubject = byId.get(row.id);
    const byAddress = byEmail.get(row.email);
    if (!bySubject && !byAddress) counts.wouldInsert++;
    else if (
      bySubject &&
      bySubject === byAddress &&
      bySubject.password_hash === row.password_hash &&
      bySubject.user_id === row.user_id &&
      bySubject.email_confirmed_at === row.email_confirmed_at &&
      bySubject.status === row.status
    ) {
      counts.verified++;
    } else counts.conflicts++;
  }
  return counts;
}

async function readSource(client: Client) {
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await client.query("SET LOCAL TIME ZONE 'UTC'");
  const { rows } = await client.query<SourceAuthUser>(`
    SELECT id, email, encrypted_password, email_confirmed_at::text, created_at::text, updated_at::text,
      deleted_at IS NOT NULL AS deleted,
      coalesce(banned_until > transaction_timestamp(), false) AS banned
    FROM auth.users
    ORDER BY id
  `);
  await client.query("COMMIT");
  return rows;
}

async function readOwners(client: Client): Promise<OwnerSnapshot> {
  const { rows: users } = await client.query<BusinessUser>(`
    SELECT id, auth_id, email, status, merged_into_user_id FROM public.users ORDER BY id
  `);
  const { rows: identities } = await client.query<Identity>(`
    SELECT user_id, kind, provider, provider_subject, normalized_value, status
    FROM public.user_identities WHERE kind = 'email' OR provider = 'supabase_auth' ORDER BY id
  `);
  return { users, identities };
}

async function resolveOwners(client: Client, owners: OwnerSnapshot) {
  const canonicalIds = new Map<string, string>();
  const database = drizzle(client);
  for (const user of owners.users) {
    const canonicalId =
      user.status === "active" ? user.id : await resolveCanonicalUserId(database, user.id);
    if (!canonicalId) throw new MigrationError("Target contains an unresolved user alias.");
    canonicalIds.set(user.id, canonicalId);
  }
  return canonicalIds;
}

async function readCredentials(client: Client, rows: readonly Credential[]) {
  const result = await client.query<Credential>(
    `
    SELECT id, email, password_hash, user_id, email_confirmed_at::text, status
    FROM public.auth_credentials WHERE id = ANY($1::uuid[]) OR email = ANY($2::text[])
  `,
    [rows.map(({ id }) => id), rows.map(({ email }) => email)],
  );
  return result.rows;
}

const incoming = `jsonb_to_recordset($1::jsonb) AS incoming(
  id uuid, email text, password_hash text, user_id uuid, email_confirmed_at timestamptz,
  status text, created_at timestamptz, updated_at timestamptz
)`;

async function applyCredentials(
  client: Client,
  owners: OwnerSnapshot,
  credentials: ReturnType<typeof planAuthMigration>["credentials"],
) {
  await client.query("BEGIN");
  await client.query("SET LOCAL lock_timeout = '5s'");
  await client.query("LOCK TABLE public.users, public.user_identities IN SHARE MODE");
  if (JSON.stringify(await readOwners(client)) !== JSON.stringify(owners))
    throw new MigrationError("Target identity data changed during planning. Re-run the dry run.");

  const values = [JSON.stringify(credentials)];
  const result = await client.query(
    `
    INSERT INTO public.auth_credentials
      (id, email, password_hash, user_id, email_confirmed_at, status, created_at, updated_at)
    SELECT id, email, password_hash, user_id, email_confirmed_at, status,
      coalesce(created_at, now()), coalesce(updated_at, now())
    FROM ${incoming}
    ON CONFLICT DO NOTHING
  `,
    values,
  );
  const {
    rows: [verification],
  } = await client.query<{ mismatch: boolean }>(
    `
    SELECT EXISTS (
      SELECT 1 FROM ${incoming}
      LEFT JOIN public.auth_credentials AS stored USING (id)
      WHERE stored.id IS NULL OR
        (stored.email, stored.password_hash, stored.user_id, stored.email_confirmed_at, stored.status)
          IS DISTINCT FROM
        (incoming.email, incoming.password_hash, incoming.user_id, incoming.email_confirmed_at, incoming.status)
    ) AS mismatch
  `,
    values,
  );
  if (verification!.mismatch)
    throw new MigrationError("Target credentials changed during apply. Import rolled back.");
  await client.query("COMMIT");
  return result.rowCount ?? 0;
}

export async function runAuthMigration(
  args: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
) {
  if (args.length !== 1 || !["--dry-run", "--apply"].includes(args[0]!))
    throw new MigrationError("Specify exactly one option: --dry-run or --apply.");

  const targetUrl = requireAuthMigrationTarget(env.DATABASE_URL);
  const sourceUrl = databaseUrl(
    env.RIVALHUB_AUTH_SOURCE_DATABASE_URL,
    "RIVALHUB_AUTH_SOURCE_DATABASE_URL",
  );
  if (databaseEndpoint(sourceUrl) === databaseEndpoint(targetUrl))
    throw new MigrationError("Source and target must be separate databases.");
  const makeClient = (url: URL) =>
    new Client({
      ...postgresConnection(url.toString()),
      connectionTimeoutMillis: 10_000,
      statement_timeout: 60_000,
    });
  const source = makeClient(sourceUrl);
  const target = makeClient(targetUrl);
  let stage = "source read";
  try {
    await source.connect();
    const sourceRows = await readSource(source);
    stage = "target preflight";
    await target.connect();
    await target.query("SET TIME ZONE 'UTC'");
    await target.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const owners = await readOwners(target);
    const canonical = await resolveOwners(target, owners);
    await target.query("COMMIT");

    const plan = planAuthMigration(sourceRows, owners, canonical);
    const before = reconcileAuthCredentials(
      plan.credentials,
      await readCredentials(target, plan.credentials),
    );

    const ready =
      plan.summary.duplicateSource === 0 &&
      plan.summary.ambiguousOwner === 0 &&
      before.conflicts === 0;
    console.log(JSON.stringify({ mode: args[0], ...plan.summary, ...before, ready }));
    if (!ready)
      throw new MigrationError(
        "Auth migration requires conflict-free source and target reconciliation.",
      );
    if (args[0] === "--dry-run") return;

    stage = "target write";
    const inserted = await applyCredentials(target, owners, plan.credentials);
    stage = "target read-back";
    const after = reconcileAuthCredentials(
      plan.credentials,
      await readCredentials(target, plan.credentials),
    );
    console.log(JSON.stringify({ inserted, ...after, expected: plan.summary.source }));
    if (after.verified !== plan.summary.source)
      throw new MigrationError("Target read-back does not match the migration plan.");
  } catch (error) {
    if (error instanceof MigrationError) throw error;
    throw new MigrationError(`Auth migration failed during ${stage}.`);
  } finally {
    await Promise.allSettled([source.end(), target.end()]);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runAuthMigration(process.argv.slice(2), process.env).catch((error: unknown) => {
    console.error(
      error instanceof MigrationError ? error.message : "Auth migration configuration failed.",
    );
    process.exitCode = 1;
  });
}
