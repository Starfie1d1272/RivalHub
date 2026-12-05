import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitAdmissionNoticeEducation } from "../../../src/actions/education-verifications";
import { createLocalPool } from "./harness/database";

const { requireAuthMock, auditActorIdMock, connection } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  auditActorIdMock: vi.fn((session: { userId: string }) => session.userId),
  connection: { loseNextCommit: false },
}));

vi.mock("@/db/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/db/client")>();
  return {
    ...original,
    db: new Proxy(original.db, {
      get(target, property) {
        if (property !== "transaction" || !connection.loseNextCommit)
          return Reflect.get(target, property);
        const loseCommit: typeof target.transaction = async (callback, config) => {
          connection.loseNextCommit = false;
          await target.transaction(callback, config);
          throw new Error("COMMIT response lost");
        };
        return loseCommit;
      },
    }),
  };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({
  requireAuth: requireAuthMock,
  requireSuperAdmin: vi.fn(),
  auditActorId: auditActorIdMock,
}));
const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function manualForm(institutionId: string): FormData {
  const form = new FormData();
  form.set("institutionId", institutionId);
  form.set("file", new File([PNG_SIGNATURE], "original-name-with-pii.png", { type: "image/png" }));
  return form;
}

describe("manual education verification PostgreSQL workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    connection.loseNextCommit = false;
    auditActorIdMock.mockImplementation((session: { userId: string }) => session.userId);
  });

  it("serializes concurrent submissions, allows rejected resubmission, and stops after approval", async () => {
    const pool = createLocalPool({ max: 4 });
    const userId = randomUUID();
    const email = `education-manual-${userId}@local.test`;
    const session = { userId, email };

    try {
      const institution = await pool.query<{ id: string }>(
        "SELECT id FROM institutions ORDER BY id LIMIT 1",
      );
      if (!institution.rows[0]) throw new Error("Local fixture 需要高校目录记录。");
      const institutionId = institution.rows[0].id;
      await pool.query("INSERT INTO users (id, email, email_verified_at) VALUES ($1, $2, now())", [
        userId,
        email,
      ]);
      requireAuthMock.mockResolvedValue(session);

      const concurrent = await Promise.all([
        submitAdmissionNoticeEducation(manualForm(institutionId)),
        submitAdmissionNoticeEducation(manualForm(institutionId)),
      ]);
      expect(
        concurrent.map((result) => (result.success ? result.data : result.error.code)).sort(),
      ).toEqual(["already_pending", "created"]);

      const first = await pool.query<{
        id: string;
        evidence_object_key: string;
        evidence_code: string | null;
        status: string;
      }>(
        `SELECT id, evidence_object_key, evidence_code, status::text AS status
         FROM education_verifications WHERE user_id = $1`,
        [userId],
      );
      expect(first.rows).toHaveLength(1);
      expect(first.rows[0]).toMatchObject({ evidence_code: null, status: "pending" });
      expect(first.rows[0]?.evidence_object_key).not.toContain(email);
      expect(first.rows[0]?.evidence_object_key).not.toContain("original-name-with-pii");

      const asset = await pool.query(
        "SELECT kind, visibility, bytes FROM stored_assets WHERE id = $1",
        [first.rows[0]!.evidence_object_key],
      );
      expect(asset.rows).toEqual([
        { kind: "education-evidence", visibility: "private", bytes: Buffer.from(PNG_SIGNATURE) },
      ]);

      const audit = await pool.query<{ meta: Record<string, unknown> }>(
        "SELECT meta FROM audit_logs WHERE actor_id = $1 AND action = 'education_verification.submit' AND target_id = $2",
        [userId, first.rows[0]!.id],
      );
      expect(audit.rows).toHaveLength(1);
      expect(audit.rows[0]?.meta).toEqual({ institutionId, evidenceType: "manual_other" });

      await pool.query(
        "UPDATE education_verifications SET status = 'rejected', reviewed_by = 'local-admin', reviewed_at = now(), review_note = '材料不清晰' WHERE id = $1",
        [first.rows[0]!.id],
      );
      await expect(submitAdmissionNoticeEducation(manualForm(institutionId))).resolves.toEqual({
        success: true,
        data: "created",
      });

      const second = await pool.query<{ id: string; status: string }>(
        "SELECT id, status::text AS status FROM education_verifications WHERE user_id = $1 ORDER BY created_at, id",
        [userId],
      );
      expect(second.rows).toHaveLength(2);
      expect(second.rows.map((row) => row.status)).toEqual(["rejected", "pending"]);

      await pool.query(
        "UPDATE education_verifications SET status = 'approved', reviewed_by = 'local-admin', reviewed_at = now() WHERE id = $1",
        [second.rows[1]!.id],
      );
      await expect(submitAdmissionNoticeEducation(manualForm(institutionId))).resolves.toEqual({
        success: true,
        data: "already_approved",
      });
    } finally {
      await pool.query("DELETE FROM audit_logs WHERE actor_id = $1", [userId]).catch(() => {});
      const removed = await pool
        .query(
          "DELETE FROM education_verifications WHERE user_id = $1 RETURNING evidence_object_key",
          [userId],
        )
        .catch(() => null);
      await pool
        .query("DELETE FROM stored_assets WHERE id::text = ANY($1::text[])", [
          removed?.rows.map((row) => row.evidence_object_key) ?? [],
        ])
        .catch(() => {});
      await pool.query("DELETE FROM users WHERE id = $1", [userId]).catch(() => {});
      await pool.end();
    }
  });

  it("keeps the evidence object when PostgreSQL committed before the response was lost", async () => {
    const pool = createLocalPool({ max: 2 });
    const userId = randomUUID();
    const email = `education-manual-failure-${userId}@local.test`;

    try {
      const institution = await pool.query<{ id: string }>(
        "SELECT id FROM institutions ORDER BY id LIMIT 1",
      );
      if (!institution.rows[0]) throw new Error("Local fixture 需要高校目录记录。");
      await pool.query("INSERT INTO users (id, email, email_verified_at) VALUES ($1, $2, now())", [
        userId,
        email,
      ]);
      requireAuthMock.mockResolvedValue({ userId, email });
      connection.loseNextCommit = true;
      await expect(
        submitAdmissionNoticeEducation(manualForm(institution.rows[0].id)),
      ).resolves.toEqual({
        success: true,
        data: "created",
      });
      await expect(
        pool.query(
          "SELECT count(*)::text AS count FROM education_verifications WHERE user_id = $1",
          [userId],
        ),
      ).resolves.toMatchObject({ rows: [{ count: "1" }] });
    } finally {
      await pool.query("DELETE FROM audit_logs WHERE actor_id = $1", [userId]).catch(() => {});
      const removed = await pool
        .query(
          "DELETE FROM education_verifications WHERE user_id = $1 RETURNING evidence_object_key",
          [userId],
        )
        .catch(() => null);
      await pool
        .query("DELETE FROM stored_assets WHERE id::text = ANY($1::text[])", [
          removed?.rows.map((row) => row.evidence_object_key) ?? [],
        ])
        .catch(() => {});
      await pool.query("DELETE FROM users WHERE id = $1", [userId]).catch(() => {});
      await pool.end();
    }
  });
});
