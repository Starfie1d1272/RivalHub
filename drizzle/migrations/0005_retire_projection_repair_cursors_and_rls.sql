DO $$
DECLARE
  rec record;
BEGIN
  FOR rec IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relrowsecurity
  LOOP
    EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', rec.relname);
  END LOOP;
END $$;--> statement-breakpoint
-- rivalhub:migration-risk: contract-cleanup 统计投影修复游标表已退役，旧镜像仍可能读取该表，回滚下界由 backwardCompatibleSince 约束
DROP TABLE IF EXISTS "statistics_projection_repair_cursors";
