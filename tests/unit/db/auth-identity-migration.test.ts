import { expect, it } from "vitest";
import {
  planAuthMigration,
  reconcileAuthCredentials,
  requireAuthMigrationTarget,
  runAuthMigration,
  type OwnerSnapshot,
  type SourceAuthUser,
} from "../../../scripts/db/migrate-auth-identities";

const confirmedAt = "2026-01-01 12:00:00.001234+00";
const passwordHash = "$2y$10$" + "a".repeat(53);

function authUser(id: string, data: Partial<SourceAuthUser> = {}): SourceAuthUser {
  return {
    id,
    email: ` ${id.toUpperCase()}@example.test `,
    encrypted_password: passwordHash,
    email_confirmed_at: confirmedAt,
    created_at: confirmedAt,
    updated_at: confirmedAt,
    deleted: false,
    banned: false,
    ...data,
  };
}

const owners: OwnerSnapshot = {
  users: [
    {
      id: "canonical",
      auth_id: null,
      email: "canonical@example.test",
      status: "active",
      merged_into_user_id: null,
    },
    {
      id: "old",
      auth_id: "merged",
      email: "merged@example.test",
      status: "merged",
      merged_into_user_id: "canonical",
    },
    {
      id: "legacy",
      auth_id: "legacy",
      email: "legacy@example.test",
      status: "active",
      merged_into_user_id: null,
    },
  ],
  identities: [
    {
      user_id: "canonical",
      kind: "auth",
      provider: "supabase_auth",
      provider_subject: "bound",
      normalized_value: "bound@example.test",
      status: "active",
    },
  ],
};
const canonical = new Map([
  ["old", "canonical"],
  ["canonical", "canonical"],
  ["legacy", "legacy"],
]);

it("keeps bound, unbound, unverified, passwordless, merged and revoked rows with their original IDs", () => {
  const source = [
    authUser("bound"),
    authUser("unbound"),
    authUser("unverified", { email_confirmed_at: null }),
    authUser("passwordless", { email: "CANONICAL@example.test", encrypted_password: "" }),
    authUser("merged"),
    authUser("deleted", { email: null, deleted: true }),
    authUser("legacy", { banned: true }),
  ];
  const { credentials, summary } = planAuthMigration(source, owners, canonical);
  expect(credentials).toMatchObject([
    {
      id: "bound",
      email: "bound@example.test",
      user_id: "canonical",
      password_hash: passwordHash,
      status: "active",
    },
    { id: "unbound", user_id: null, password_hash: passwordHash, status: "active" },
    { id: "unverified", user_id: null, email_confirmed_at: null, status: "active" },
    { id: "passwordless", user_id: "canonical", password_hash: null, status: "active" },
    { id: "merged", user_id: "canonical", email_confirmed_at: confirmedAt, status: "active" },
    { id: "deleted", email: "deleted@auth-migration.invalid", user_id: null, status: "revoked" },
    { id: "legacy", user_id: "legacy", status: "revoked" },
  ]);
  expect(summary).toMatchObject({
    source: 7,
    active: 5,
    revoked: 2,
    bound: 4,
    unbound: 3,
    confirmed: 6,
    unconfirmed: 1,
    withPassword: 6,
    withoutPassword: 1,
    merged: 1,
    softDeleted: 1,
    banned: 1,
    noEmail: 1,
    duplicateSource: 0,
    ambiguousOwner: 0,
    unsupportedPasswordHash: 0,
  });
  expect(JSON.stringify(summary)).not.toContain(passwordHash);
});

it("counts conflicts and identifies a withdrawn identity without treating a retired alias as a new person", () => {
  const target: OwnerSnapshot = {
    users: owners.users,
    identities: [
      ...owners.identities,
      {
        user_id: "canonical",
        kind: "auth",
        provider: "supabase_auth",
        provider_subject: "withdrawn",
        normalized_value: "withdrawn@example.test",
        status: "revoked",
      },
    ],
  };
  const { credentials, summary } = planAuthMigration(
    [
      authUser("bound", { email: "legacy@example.test" }),
      authUser("first", { email: "same@example.test" }),
      authUser("second", { email: " SAME@example.test " }),
      authUser("withdrawn"),
    ],
    target,
    canonical,
  );
  expect(summary).toMatchObject({
    source: 4,
    ambiguousOwner: 1,
    duplicateSource: 1,
    withdrawnIdentity: 1,
  });
  expect(credentials.map(({ id, user_id }) => ({ id, user_id }))).toEqual([
    { id: "first", user_id: null },
    { id: "withdrawn", user_id: "canonical" },
  ]);
});

it.each([
  "postgresql://private:private@db.project.supabase.co/postgres",
  "postgres://private:private@aws-0-example.pooler.supabase.com:6543/postgres",
  "postgresql://private:private@SUPABASE.CO./postgres",
  "postgresql://private:private@127.0.0.1/postgres?host=db.project.supabase.co",
])("rejects hosted and overridden targets without logging the DSN", async (url) => {
  expect(() => requireAuthMigrationTarget(url)).toThrow(/hosted Supabase|connection overrides/);
  const error: unknown = await runAuthMigration(["--apply"], { DATABASE_URL: url }).catch(
    (failure: unknown) => failure,
  );
  expect((error as Error).message).not.toContain("private");
  expect((error as Error).message).not.toContain(url);
});

it("accepts a self-hosted target and compares missing, identical and conflicting records by ID and email", () => {
  expect(
    requireAuthMigrationTarget("postgres://rivalhub@postgres/rivalhub?sslmode=disable").hostname,
  ).toBe("postgres");
  const desired = planAuthMigration(
    [authUser("bound"), authUser("unbound")],
    owners,
    canonical,
  ).credentials;
  expect(reconcileAuthCredentials(desired, [])).toEqual({
    wouldInsert: 2,
    verified: 0,
    conflicts: 0,
  });
  expect(reconcileAuthCredentials(desired, desired)).toEqual({
    wouldInsert: 0,
    verified: 2,
    conflicts: 0,
  });
  const [bound, unbound] = desired;
  expect(
    reconcileAuthCredentials(desired, [
      { ...bound!, password_hash: "different hash" },
      { ...unbound!, id: "unrelated" },
    ]),
  ).toEqual({ wouldInsert: 0, verified: 0, conflicts: 2 });
});
