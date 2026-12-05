import { readdirSync, readFileSync } from "node:fs";
import { extname, join, posix, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import {
  checkDomainDependencies,
  type DomainModule,
  type DomainReport,
} from "./domain-dependencies";

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"]);
const CLIENT_BOUNDARY_PATHS = ["src/db/"];
const SERVER_OWNER_PATHS = ["src/lib/observability/server.ts"];

export type ArchitectureRuleId =
  | "ARCH_CLIENT_SERVER"
  | "ARCH_LIB_ENTRYPOINT"
  | "ARCH_CANONICAL_PROVIDER"
  | "ARCH_SCHEMA_CONTRACT"
  | "ARCH_AUDIT_WRITER"
  | "ARCH_PAGE_AGGREGATE"
  | "ARCH_DOMAIN_DEPENDENCY"
  | "ARCH_RUNTIME_CYCLE"
  | "ARCH_UNKNOWN_MODULE"
  | "ARCH_STALE_EXCEPTION";

export interface ArchitectureViolation {
  ruleId: ArchitectureRuleId;
  file: string;
  target?: string;
  message: string;
}

export interface ArchitectureCheckOptions {
  rootDir?: string;
  /** In-memory source map used by unit tests; keys are repository-relative paths. */
  files?: Record<string, string>;
  onDomainReport?: (report: DomainReport) => void;
}

interface SourceRecord {
  path: string;
  source: string;
  ast: ts.SourceFile;
  useClient: boolean;
  useServer: boolean;
  serverOnly: boolean;
  allEdges: ModuleEdge[];
  runtimeEdges: ModuleEdge[];
  computedImports: number[];
}

interface ModuleEdge {
  specifier: string;
  runtime: boolean;
}

interface ModuleGraph {
  records: Map<string, SourceRecord>;
  resolver: ModuleResolver;
  violations: ArchitectureViolation[];
}

interface ModuleResolver {
  rootDir: string;
  compilerOptions: ts.CompilerOptions;
  host: ts.ModuleResolutionHost;
  moduleCache: ts.ModuleResolutionCache;
  cache: Map<string, string | null>;
}

export function checkArchitecture(options: ArchitectureCheckOptions = {}): ArchitectureViolation[] {
  const rootDir = resolve(options.rootDir ?? process.cwd());
  const records = loadRecords(options, rootDir);
  const graph: ModuleGraph = {
    records,
    resolver: createModuleResolver(rootDir, options.files),
    violations: [],
  };
  const seenViolations = new Set<string>();

  const report = (violation: ArchitectureViolation) => {
    const key = `${violation.ruleId}|${violation.file}|${violation.target ?? ""}|${violation.message}`;
    if (!seenViolations.has(key)) {
      seenViolations.add(key);
      graph.violations.push(violation);
    }
  };

  for (const record of records.values()) {
    for (const edge of record.allEdges) {
      checkCanonicalProvider(record, edge.specifier, report);
      if (!record.path.startsWith("src/db/schema/")) continue;
      const target = resolveLocalModule(record.path, edge.specifier, graph.records, graph.resolver);
      if (
        target &&
        ((target.path.startsWith("src/lib/bracket/") &&
          target.path !== "src/lib/bracket/storage-contract.ts") ||
          target.path === "src/lib/competition-qualification/eligibility.ts")
      ) {
        report({
          ruleId: "ARCH_SCHEMA_CONTRACT",
          file: record.path,
          target: target.path,
          message: "Schema 只依赖持久化值契约。",
        });
      }
    }
    checkAuditWriter(record, report);
    checkPageAggregates(record, report);
  }

  const libraryVisited = new Set<string>();
  for (const root of records.values()) {
    if (!root.path.startsWith("src/lib/")) continue;
    traverseLibrary(root, graph, libraryVisited, report);
  }

  const clientVisited = new Set<string>();
  for (const root of records.values()) {
    if (!root.useClient) continue;
    traverseClient(root, graph, clientVisited, report);
  }

  const domainModules = new Map<string, DomainModule>();
  for (const record of records.values()) {
    for (const line of record.computedImports) {
      report({
        ruleId: "ARCH_UNKNOWN_MODULE",
        file: record.path,
        message: `第 ${line} 行的动态 import/require 必须使用可解析的字面量。`,
      });
    }
    const externalRuntime: string[] = [];
    const edges = record.allEdges.flatMap((edge) => {
      const target = resolveLocalModule(record.path, edge.specifier, records, graph.resolver);
      if (!target) {
        if (
          edge.runtime &&
          (edge.specifier.startsWith("@/") || /^\.\.?\//.test(edge.specifier)) &&
          !/\.(css|json|png|svg|woff2|jpe?g|webp)$/.test(edge.specifier)
        ) {
          report({
            ruleId: "ARCH_UNKNOWN_MODULE",
            file: record.path,
            target: edge.specifier,
            message: "运行时本地模块必须解析到检查范围内的源码。",
          });
        } else if (edge.runtime) {
          externalRuntime.push(edge.specifier);
        }
        return [];
      }
      const serverActionProxy = clientVisited.has(record.path) && target.useServer;
      const kind = !edge.runtime ? "type" : serverActionProxy ? "proxy" : "runtime";
      return [{ target: target.path, kind } as const];
    });
    domainModules.set(record.path, {
      serverOnly: isClientForbiddenTarget(record) || record.useServer,
      edges,
      externalRuntime,
    });
  }
  const domainReport = checkDomainDependencies(domainModules, report, !options.files);
  options.onDomainReport?.(domainReport);

  return graph.violations.sort((a, b) =>
    `${a.file}|${a.ruleId}|${a.target ?? ""}`.localeCompare(
      `${b.file}|${b.ruleId}|${b.target ?? ""}`,
    ),
  );
}

/** UI entrypoints consume domain summaries, never own SQL metric definitions. */
function checkPageAggregates(
  record: SourceRecord,
  report: (violation: ArchitectureViolation) => void,
): void {
  if (!record.path.startsWith("src/app/") && !record.path.startsWith("src/components/")) return;
  const aggregateNames = new Set([
    "count",
    "countDistinct",
    "sum",
    "sumDistinct",
    "avg",
    "avgDistinct",
    "min",
    "max",
  ]);
  for (const node of record.ast.statements) {
    if (
      !ts.isImportDeclaration(node) ||
      !ts.isStringLiteral(node.moduleSpecifier) ||
      node.moduleSpecifier.text !== "drizzle-orm"
    )
      continue;
    const bindings = node.importClause?.namedBindings;
    if (
      bindings &&
      ts.isNamedImports(bindings) &&
      bindings.elements.some((element) =>
        aggregateNames.has((element.propertyName ?? element.name).text),
      )
    ) {
      report({
        ruleId: "ARCH_PAGE_AGGREGATE",
        file: record.path,
        message: "页面/组件必须消费领域 read model 的指标，不能直接定义数据库聚合。",
      });
    }
  }
  const visit = (node: ts.Node): void => {
    if (
      ts.isTaggedTemplateExpression(node) &&
      /\b(count|sum|avg|min|max)\s*\(/i.test(node.template.getText(record.ast))
    ) {
      report({
        ruleId: "ARCH_PAGE_AGGREGATE",
        file: record.path,
        message: "SQL 聚合指标必须由领域 read model 统一拥有，不能写在页面/组件内。",
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(record.ast);
}

function checkAuditWriter(
  record: SourceRecord,
  report: (violation: ArchitectureViolation) => void,
): void {
  if (record.path === "src/lib/audit/write.ts") return;
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "insert"
    ) {
      const target = node.arguments[0];
      if (target && ts.isIdentifier(target) && target.text === "auditLogs") {
        report({
          ruleId: "ARCH_AUDIT_WRITER",
          file: record.path,
          target: "src/lib/audit/write.ts",
          message: "普通业务代码必须经 writeAuditInTx() 写入 audit_logs。",
        });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(record.ast);
}

export function formatArchitectureViolation(violation: ArchitectureViolation): string {
  const target = violation.target ? ` -> ${violation.target}` : "";
  return `${violation.ruleId} ${violation.file}${target}: ${violation.message}`;
}

function loadRecords(
  options: ArchitectureCheckOptions,
  rootDir: string,
): Map<string, SourceRecord> {
  const files = options.files
    ? new Map(Object.entries(options.files).map(([path, source]) => [normalizePath(path), source]))
    : readRepositoryFiles(resolve(rootDir, "src"));

  return new Map(
    [...files.entries()]
      .filter(
        ([path]) => path.startsWith("src/") && isSourcePath(path) && !/\.d\.[cm]?ts$/.test(path),
      )
      .filter(
        ([path]) =>
          !/\/(?:__tests__|test|tests)\//.test(path) &&
          !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(path),
      )
      .map(([path, source]) => {
        const ast = ts.createSourceFile(
          path,
          source,
          ts.ScriptTarget.Latest,
          true,
          scriptKind(path),
        );
        const { edges: allEdges, computedImports } = moduleEdges(ast);
        const runtimeEdges = allEdges.filter((edge) => edge.runtime);
        return [
          path,
          {
            path,
            source,
            ast,
            useClient: hasDirective(ast, "use client"),
            useServer: hasDirective(ast, "use server"),
            serverOnly: runtimeEdges.some((edge) => edge.specifier === "server-only"),
            allEdges,
            runtimeEdges,
            computedImports,
          } satisfies SourceRecord,
        ];
      }),
  );
}

function createModuleResolver(rootDir: string, files?: Record<string, string>): ModuleResolver {
  const normalizeAbsolutePath = (path: string) => normalizePath(resolve(path));
  const inMemoryFiles = new Map<string, string>();
  if (files) {
    for (const [path, source] of Object.entries(files)) {
      inMemoryFiles.set(normalizeAbsolutePath(resolve(rootDir, normalizePath(path))), source);
    }
  }

  const hasInMemoryFileUnder = (directory: string) => {
    const normalizedDirectory = normalizeAbsolutePath(directory).replace(/[\\/]$/, "");
    return [...inMemoryFiles.keys()].some((fileName) =>
      fileName.startsWith(`${normalizedDirectory}/`),
    );
  };

  const host: ts.ModuleResolutionHost = {
    fileExists: (fileName) =>
      inMemoryFiles.has(normalizeAbsolutePath(fileName)) || ts.sys.fileExists(fileName),
    readFile: (fileName) =>
      inMemoryFiles.get(normalizeAbsolutePath(fileName)) ?? ts.sys.readFile(fileName),
    directoryExists: (directory) =>
      hasInMemoryFileUnder(directory) || ts.sys.directoryExists(directory),
    realpath: (fileName) => ts.sys.realpath?.(fileName) ?? fileName,
  };

  const configPath =
    ts.findConfigFile(rootDir, ts.sys.fileExists, "tsconfig.app.json") ??
    ts.findConfigFile(rootDir, ts.sys.fileExists, "tsconfig.json");
  if (!configPath) {
    throw new Error(
      `Architecture checker could not find tsconfig.app.json or tsconfig.json under ${rootDir}`,
    );
  }

  const parsed = ts.getParsedCommandLineOfConfigFile(
    configPath,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
        throw new Error(
          `Architecture checker could not parse ${configPath}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")}`,
        );
      },
    },
  );
  if (!parsed) {
    throw new Error(`Architecture checker could not parse ${configPath}`);
  }

  const canonicalName = ts.sys.useCaseSensitiveFileNames
    ? (name: string) => name
    : (name: string) => name.toLowerCase();
  const moduleCache = ts.createModuleResolutionCache(rootDir, canonicalName, parsed.options);
  return { rootDir, compilerOptions: parsed.options, host, moduleCache, cache: new Map() };
}

function readRepositoryFiles(sourceDir: string): Map<string, string> {
  const files = new Map<string, string>();
  const walk = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolutePath = join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(absolutePath);
        continue;
      }
      const path = normalizePath(relative(resolve(sourceDir, ".."), absolutePath));
      if (isSourcePath(path)) files.set(path, readFileSync(absolutePath, "utf8"));
    }
  };
  walk(sourceDir);
  return files;
}

function isSourcePath(path: string): boolean {
  return SOURCE_EXTENSIONS.has(extname(path));
}

function scriptKind(path: string): ts.ScriptKind {
  if (path.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (path.endsWith(".jsx")) return ts.ScriptKind.JSX;
  return /\.[cm]?js$/.test(path) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
}

function normalizePath(path: string): string {
  return posix.normalize(path.replaceAll("\\", "/")).replace(/^\.\//, "");
}

function hasDirective(ast: ts.SourceFile, directive: string): boolean {
  for (const statement of ast.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) break;
    if (statement.expression.text === directive) return true;
  }
  return false;
}

function moduleEdges(ast: ts.SourceFile) {
  const edges: ModuleEdge[] = [];
  const computedImports: number[] = [];
  const add = (specifier: string, runtime: boolean) => {
    edges.push({ specifier, runtime });
  };

  for (const statement of ast.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      add(statement.moduleSpecifier.text, isRuntimeImport(statement));
    } else if (
      ts.isExportDeclaration(statement) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      add(statement.moduleSpecifier.text, isRuntimeExport(statement));
    } else if (
      ts.isImportEqualsDeclaration(statement) &&
      ts.isExternalModuleReference(statement.moduleReference)
    ) {
      const expression = statement.moduleReference.expression;
      if (expression && ts.isStringLiteral(expression)) add(expression.text, !statement.isTypeOnly);
    }
  }

  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"))
    ) {
      const argument = node.arguments[0];
      if (argument && ts.isStringLiteralLike(argument)) add(argument.text, true);
      else computedImports.push(ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1);
    }
    if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      add(node.argument.literal.text, false);
    }
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(ast, visit);
  return { edges: dedupeEdges(edges), computedImports };
}

function isRuntimeImport(statement: ts.ImportDeclaration): boolean {
  const clause = statement.importClause;
  if (!clause) return true;
  if (clause.isTypeOnly) return false;
  if (clause.name || (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)))
    return true;
  return clause.namedBindings
    ? clause.namedBindings.elements.some((element) => !element.isTypeOnly)
    : true;
}

function isRuntimeExport(statement: ts.ExportDeclaration): boolean {
  if (statement.isTypeOnly) return false;
  if (!statement.exportClause || !ts.isNamedExports(statement.exportClause)) return true;
  return statement.exportClause.elements.some((element) => !element.isTypeOnly);
}

function dedupeEdges(edges: ModuleEdge[]): ModuleEdge[] {
  const seen = new Set<string>();
  return edges.filter((edge) => {
    const key = `${edge.specifier}|${edge.runtime}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function checkCanonicalProvider(
  record: SourceRecord,
  specifier: string,
  report: (violation: ArchitectureViolation) => void,
) {
  if (specifier === "brackets-manager" && !record.path.startsWith("src/lib/bracket/")) {
    report({
      ruleId: "ARCH_CANONICAL_PROVIDER",
      file: record.path,
      target: specifier,
      message:
        "brackets-manager 只能由 src/lib/bracket/ adapter 持有；调用方应依赖 canonical bracket owner。",
    });
  } else if (specifier.startsWith("@supabase/") && record.path.startsWith("src/")) {
    report({
      ruleId: "ARCH_CANONICAL_PROVIDER",
      file: record.path,
      target: specifier,
      message: "应用运行时使用本地认证和存储，Supabase SDK 仅供仓库脚本使用。",
    });
  }
}

function traverseLibrary(
  record: SourceRecord,
  graph: ModuleGraph,
  visited: Set<string>,
  report: (violation: ArchitectureViolation) => void,
) {
  if (visited.has(record.path)) return;
  visited.add(record.path);

  for (const edge of record.runtimeEdges) {
    const target = resolveLocalModule(record.path, edge.specifier, graph.records, graph.resolver);
    if (!target) continue;
    if (
      target.path.startsWith("src/actions/") ||
      target.path.startsWith("src/app/") ||
      target.path.startsWith("src/components/")
    ) {
      report({
        ruleId: "ARCH_LIB_ENTRYPOINT",
        file: record.path,
        target: target.path,
        message:
          "src/lib/ canonical domain/library code 不能依赖 action、app 或 component entrypoint；让 entrypoint 调用 lib owner。",
      });
    }
    traverseLibrary(target, graph, visited, report);
  }
}

function traverseClient(
  record: SourceRecord,
  graph: ModuleGraph,
  visited: Set<string>,
  report: (violation: ArchitectureViolation) => void,
) {
  if (visited.has(record.path)) return;
  visited.add(record.path);

  if (record.serverOnly) {
    report({
      ruleId: "ARCH_CLIENT_SERVER",
      file: record.path,
      target: "server-only",
      message: "use client 模块不能直接导入 server-only；通过 use server action 返回显式 DTO。",
    });
  }

  for (const edge of record.runtimeEdges) {
    const target = resolveLocalModule(record.path, edge.specifier, graph.records, graph.resolver);
    if (!target) continue;
    if (target.useServer) continue;
    if (isClientForbiddenTarget(target)) {
      report({
        ruleId: "ARCH_CLIENT_SERVER",
        file: record.path,
        target: target.path,
        message:
          "use client graph 不能到达 server-only、数据库、secret/provider 或 observability server facade；通过 use server action 返回显式 DTO。",
      });
      continue;
    }
    traverseClient(target, graph, visited, report);
  }
}

function isClientForbiddenTarget(record: SourceRecord): boolean {
  return (
    record.serverOnly ||
    CLIENT_BOUNDARY_PATHS.some((prefix) => record.path.startsWith(prefix)) ||
    SERVER_OWNER_PATHS.includes(record.path)
  );
}

function resolveLocalModule(
  importer: string,
  specifier: string,
  records: Map<string, SourceRecord>,
  resolver: ModuleResolver,
): SourceRecord | undefined {
  const cacheKey = `${importer}\0${specifier}`;
  if (!resolver.cache.has(cacheKey)) {
    const resolved = ts.resolveModuleName(
      specifier,
      resolve(resolver.rootDir, importer),
      resolver.compilerOptions,
      resolver.host,
      resolver.moduleCache,
    ).resolvedModule;
    const resolvedPath = resolved
      ? normalizePath(relative(resolver.rootDir, resolved.resolvedFileName))
      : null;
    resolver.cache.set(cacheKey, resolvedPath);
  }
  const resolvedPath = resolver.cache.get(cacheKey);
  return resolvedPath ? records.get(resolvedPath) : undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const violations = checkArchitecture({
    onDomainReport: process.argv.includes("--report")
      ? (report) => console.log(JSON.stringify(report, null, 2))
      : undefined,
  });
  if (violations.length > 0) {
    console.error(`Architecture contract failed with ${violations.length} violation(s):`);
    for (const violation of violations) console.error(formatArchitectureViolation(violation));
    process.exitCode = 1;
  } else {
    console.log("Architecture contract passed.");
  }
}
