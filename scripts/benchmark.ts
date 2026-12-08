/**
 * TravelVN PostgreSQL EXPLAIN (ANALYZE, BUFFERS) Benchmark Suite
 *
 * Measures real query plans, index utilization, buffer hits/reads, planning time,
 * and execution time across the 6 core OTA queries defined in prisma/schema.prisma.
 *
 * SAFETY GUARD:
 *   By default, this script REFUSES to run against any non-local database host
 *   (e.g. Neon, Supabase, RDS) to prevent accidental benchmark seeding in production.
 *   Allowed hosts by default: localhost, 127.0.0.1, ::1, postgres.
 *   Pass --allow-remote only if you intentionally target a disposable remote instance.
 *
 * Usage:
 *   npx tsx scripts/benchmark.ts
 *   npx tsx scripts/benchmark.ts --scale=small|medium|large
 *   npx tsx scripts/benchmark.ts --scale=medium --keep-data
 */

import { PrismaClient, OrderStatus, PaymentMethod, PaymentStatus, RecordStatus } from "@prisma/client";

type ScalePreset = "small" | "medium" | "large";

interface ScaleConfig {
  tours: number;
  departures: number;
  orders: number;
  auditLogs: number;
  webhookLogs: number;
}

const SCALE_PRESETS: Record<ScalePreset, ScaleConfig> = {
  small: {
    tours: 200,
    departures: 1000,
    orders: 1000,
    auditLogs: 500,
    webhookLogs: 500,
  },
  medium: {
    tours: 1000,
    departures: 5000,
    orders: 5000,
    auditLogs: 2000,
    webhookLogs: 2000,
  },
  large: {
    tours: 5000,
    departures: 25000,
    orders: 25000,
    auditLogs: 10000,
    webhookLogs: 10000,
  },
};

const BENCH_PREFIX = "BENCH_";
const SAFE_LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "postgres"]);

interface PlanNode {
  "Node Type": string;
  "Index Name"?: string;
  "Relation Name"?: string;
  "Shared Hit Blocks"?: number;
  "Shared Read Blocks"?: number;
  Plans?: PlanNode[];
}

interface ExplainJsonRoot {
  Plan: PlanNode;
  "Planning Time"?: number;
  "Execution Time"?: number;
}

interface QueryBenchmarkResult {
  id: string;
  name: string;
  expectedIndex: string;
  scanNodes: string[];
  hasSeqScan: boolean;
  sharedHitBlocks: number;
  sharedReadBlocks: number;
  planningTimeMs: number;
  executionTimeMs: number;
}

function parseCliArgs(argv: string[]): {
  scale: ScalePreset;
  allowRemote: boolean;
  keepData: boolean;
} {
  let scale: ScalePreset = "medium";
  let allowRemote = false;
  let keepData = false;

  for (const arg of argv) {
    if (arg.startsWith("--scale=")) {
      const value = arg.slice("--scale=".length).trim().toLowerCase();
      if (value === "small" || value === "medium" || value === "large") {
        scale = value;
      } else {
        throw new Error(`Invalid --scale="${value}". Expected small | medium | large.`);
      }
    } else if (arg === "--allow-remote") {
      allowRemote = true;
    } else if (arg === "--keep-data") {
      keepData = true;
    }
  }

  return { scale, allowRemote, keepData };
}

function assertSafeDatabaseUrl(rawUrl: string | undefined, allowRemote: boolean): string {
  if (!rawUrl || !rawUrl.trim()) {
    throw new Error(
      "DATABASE_URL is not set. Point DATABASE_URL to a disposable local PostgreSQL instance (e.g. docker compose up -d postgres)."
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("DATABASE_URL is not a valid URL.");
  }

  const host = parsed.hostname.toLowerCase();
  const isLocal = SAFE_LOCAL_HOSTS.has(host);

  if (!isLocal && !allowRemote) {
    throw new Error(
      `REFUSED: DATABASE_URL host "${host}" is not a local/disposable PostgreSQL host (${[...SAFE_LOCAL_HOSTS].join(", ")}).\n` +
        `Never run benchmark seeding against production/Neon! Start local Postgres via "docker compose up -d postgres" ` +
        `or pass --allow-remote only if targeting a disposable staging DB.`
    );
  }

  return host;
}

function collectPlanMetrics(
  node: PlanNode,
  scans: string[] = [],
  totals = { hit: 0, read: 0 }
): { scans: string[]; hit: number; read: number } {
  const nodeType = node["Node Type"];
  if (
    nodeType.includes("Scan") ||
    nodeType === "Bitmap Heap Scan" ||
    nodeType === "Bitmap Index Scan"
  ) {
    const target = node["Index Name"]
      ? `${nodeType}(${node["Index Name"]})`
      : node["Relation Name"]
        ? `${nodeType}(${node["Relation Name"]})`
        : nodeType;
    scans.push(target);
  }

  // Top-level EXPLAIN buffers in PostgreSQL are cumulative on parent nodes,
  // so we read Shared Hit/Read from the root node separately and only walk
  // children to collect every scan node type.
  if (Array.isArray(node.Plans)) {
    for (const child of node.Plans) {
      collectPlanMetrics(child, scans, totals);
    }
  }

  return { scans, hit: totals.hit, read: totals.read };
}

async function cleanupBenchmarkData(prisma: PrismaClient): Promise<void> {
  await prisma.auditLog.deleteMany({
    where: { id: { startsWith: BENCH_PREFIX } },
  });
  await prisma.paymentWebhookLog.deleteMany({
    where: { eventId: { startsWith: BENCH_PREFIX } },
  });
  await prisma.order.deleteMany({
    where: { code: { startsWith: BENCH_PREFIX } },
  });
  await prisma.tourDeparture.deleteMany({
    where: { code: { startsWith: BENCH_PREFIX } },
  });
  await prisma.tour.deleteMany({
    where: { code: { startsWith: BENCH_PREFIX } },
  });
  await prisma.user.deleteMany({
    where: { email: { startsWith: `${BENCH_PREFIX.toLowerCase()}` } },
  });
  await prisma.category.deleteMany({
    where: { slug: { startsWith: `${BENCH_PREFIX.toLowerCase()}` } },
  });
}

async function seedBenchmarkData(
  prisma: PrismaClient,
  config: ScaleConfig
): Promise<{
  sampleTourId: string;
  sampleUserId: string;
  sampleWebhookEventId: string;
  sampleOrderCode: string;
}> {
  const batchSize = 500;
  const now = Date.now();
  const categoryId = `${BENCH_PREFIX}CAT_01`;
  const userCount = Math.max(20, Math.floor(config.orders / 25));

  await prisma.category.create({
    data: {
      id: categoryId,
      name: "Benchmark Category",
      slug: `${BENCH_PREFIX.toLowerCase()}cat-01`,
      position: 1,
      status: RecordStatus.ACTIVE,
      deleted: false,
    },
  });

  // 1. Seed Users
  const usersData = Array.from({ length: userCount }, (_, i) => ({
    id: `${BENCH_PREFIX}USR_${String(i).padStart(5, "0")}`,
    fullName: `Bench User ${i}`,
    email: `${BENCH_PREFIX.toLowerCase()}user_${i}@bench.local`,
    status: RecordStatus.ACTIVE,
    deleted: false,
  }));
  for (let i = 0; i < usersData.length; i += batchSize) {
    await prisma.user.createMany({ data: usersData.slice(i, i + batchSize) });
  }

  // 2. Seed Tours
  const toursData = Array.from({ length: config.tours }, (_, i) => ({
    id: `${BENCH_PREFIX}TOUR_${String(i).padStart(5, "0")}`,
    code: `${BENCH_PREFIX}T${String(i).padStart(5, "0")}`,
    name: `Benchmark Tour ${i}`,
    slug: `${BENCH_PREFIX.toLowerCase()}tour-${i}`,
    categoryId,
    position: i + 1,
    status: i % 10 === 0 ? RecordStatus.INACTIVE : RecordStatus.ACTIVE,
    priceAdult: 3_000_000 + (i % 50) * 500_000,
    priceNewAdult: 2_500_000 + (i % 50) * 450_000,
    stockAdult: 20,
    deleted: i % 20 === 0,
  }));
  for (let i = 0; i < toursData.length; i += batchSize) {
    await prisma.tour.createMany({ data: toursData.slice(i, i + batchSize) });
  }

  // 3. Seed TourDepartures
  const departuresData = Array.from({ length: config.departures }, (_, i) => {
    const tourIdx = i % config.tours;
    const dayOffset = (i % 90) - 10; // Mix past & upcoming dates
    return {
      id: `${BENCH_PREFIX}DEP_${String(i).padStart(6, "0")}`,
      tourId: `${BENCH_PREFIX}TOUR_${String(tourIdx).padStart(5, "0")}`,
      code: `${BENCH_PREFIX}D${String(i).padStart(6, "0")}`,
      departureDate: new Date(now + dayOffset * 86_400_000),
      departureLocation: i % 2 === 0 ? "Hà Nội" : "TP. Hồ Chí Minh",
      priceNewAdult: 3_500_000 + (i % 20) * 200_000,
      stockAdult: 15,
      stockChild: 8,
      stockBaby: 4,
      status: i % 12 === 0 ? RecordStatus.INACTIVE : RecordStatus.ACTIVE,
    };
  });
  for (let i = 0; i < departuresData.length; i += batchSize) {
    await prisma.tourDeparture.createMany({
      data: departuresData.slice(i, i + batchSize),
    });
  }

  // 4. Seed Orders (mix of INITIAL/UNPAID expired, INITIAL/UNPAID active, APPROVED/PAID, CANCELLED)
  const ordersData = Array.from({ length: config.orders }, (_, i) => {
    const userIdx = i % userCount;
    const mod = i % 10;
    const isExpiredHold = mod === 0;
    const isActiveHold = mod === 1;
    const isCancelled = mod === 2;
    const status = isCancelled
      ? OrderStatus.CANCELLED
      : isExpiredHold || isActiveHold
        ? OrderStatus.INITIAL
        : OrderStatus.APPROVED;
    const paymentStatus =
      status === OrderStatus.APPROVED ? PaymentStatus.PAID : PaymentStatus.UNPAID;
    const expiresAt = isExpiredHold
      ? new Date(now - 60_000 * ((i % 30) + 1))
      : isActiveHold
        ? new Date(now + 60_000 * 15)
        : null;

    return {
      id: `${BENCH_PREFIX}ORD_${String(i).padStart(6, "0")}`,
      code: `${BENCH_PREFIX}ORD${String(i).padStart(6, "0")}`,
      userId: `${BENCH_PREFIX}USR_${String(userIdx).padStart(5, "0")}`,
      fullName: `Bench Customer ${userIdx}`,
      phone: `090${String(1000000 + (i % 8999999))}`,
      email: `${BENCH_PREFIX.toLowerCase()}user_${userIdx}@bench.local`,
      subTotal: 5_000_000,
      total: 5_000_000,
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      paymentStatus,
      status,
      expiresAt,
      createdAt: new Date(now - i * 30_000),
    };
  });
  for (let i = 0; i < ordersData.length; i += batchSize) {
    await prisma.order.createMany({ data: ordersData.slice(i, i + batchSize) });
  }

  // 5. Seed PaymentWebhookLogs
  const webhookData = Array.from({ length: config.webhookLogs }, (_, i) => ({
    id: `${BENCH_PREFIX}WH_${String(i).padStart(6, "0")}`,
    provider: "SEPAY_VIETQR",
    eventId: `${BENCH_PREFIX}EVT_${String(i).padStart(6, "0")}`,
    orderCode: `${BENCH_PREFIX}ORD${String(i % config.orders).padStart(6, "0")}`,
    amount: 5_000_000,
    signatureValid: true,
    outcome: "PAID_APPROVED",
    createdAt: new Date(now - i * 15_000),
  }));
  for (let i = 0; i < webhookData.length; i += batchSize) {
    await prisma.paymentWebhookLog.createMany({
      data: webhookData.slice(i, i + batchSize),
    });
  }

  // 6. Seed AuditLogs
  const targetTypes = ["ORDER", "TOUR", "COUPON", "AdminAccount", "ROLE"];
  const actions = [
    "ORDER_UPDATED",
    "TOUR_UPDATED",
    "COUPON_CREATED",
    "ADMIN_LOGOUT_ALL",
    "ROLE_UPDATED",
  ];
  const auditData = Array.from({ length: config.auditLogs }, (_, i) => ({
    id: `${BENCH_PREFIX}AUD_${String(i).padStart(6, "0")}`,
    actorId: `${BENCH_PREFIX}ADM_01`,
    actorEmail: "admin@bench.local",
    actorRole: "Super Admin",
    action: actions[i % actions.length],
    targetType: targetTypes[i % targetTypes.length],
    targetId: `${BENCH_PREFIX}TGT_${i % 100}`,
    meta: { benchmark: true, seq: i },
    ip: "127.0.0.1",
    requestId: `${BENCH_PREFIX}REQ_${i}`,
    createdAt: new Date(now - i * 10_000),
  }));
  for (let i = 0; i < auditData.length; i += batchSize) {
    await prisma.auditLog.createMany({ data: auditData.slice(i, i + batchSize) });
  }

  return {
    sampleTourId: `${BENCH_PREFIX}TOUR_00001`,
    sampleUserId: `${BENCH_PREFIX}USR_00001`,
    sampleWebhookEventId: `${BENCH_PREFIX}EVT_000010`,
    sampleOrderCode: `${BENCH_PREFIX}ORD000010`,
  };
}

async function runExplainQuery(
  prisma: PrismaClient,
  meta: { id: string; name: string; expectedIndex: string },
  sql: string,
  params: unknown[] = []
): Promise<QueryBenchmarkResult> {
  const explainSql = `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql}`;
  const rows = await prisma.$queryRawUnsafe<Array<{ "QUERY PLAN": ExplainJsonRoot[] }>>(
    explainSql,
    ...params
  );

  const root = rows[0]?.["QUERY PLAN"]?.[0];
  if (!root || !root.Plan) {
    throw new Error(`Failed to parse EXPLAIN JSON for query ${meta.id}`);
  }

  const { scans } = collectPlanMetrics(root.Plan);
  const hasSeqScan = scans.some((s) => s.startsWith("Seq Scan"));

  return {
    id: meta.id,
    name: meta.name,
    expectedIndex: meta.expectedIndex,
    scanNodes: scans,
    hasSeqScan,
    sharedHitBlocks: root.Plan["Shared Hit Blocks"] ?? 0,
    sharedReadBlocks: root.Plan["Shared Read Blocks"] ?? 0,
    planningTimeMs: Number((root["Planning Time"] ?? 0).toFixed(3)),
    executionTimeMs: Number((root["Execution Time"] ?? 0).toFixed(3)),
  };
}

async function main(): Promise<void> {
  const { scale, allowRemote, keepData } = parseCliArgs(process.argv.slice(2));
  const host = assertSafeDatabaseUrl(process.env.DATABASE_URL, allowRemote);
  const config = SCALE_PRESETS[scale];

  const prisma = new PrismaClient();
  console.log(`\n=== TravelVN PostgreSQL EXPLAIN (ANALYZE, BUFFERS) Benchmark ===`);
  console.log(`Target Host : ${host}`);
  console.log(
    `Scale       : ${scale} (tours=${config.tours}, departures=${config.departures}, orders=${config.orders}, webhooks=${config.webhookLogs}, auditLogs=${config.auditLogs})`
  );

  try {
    console.log(`\n[1/4] Cleaning any previous ${BENCH_PREFIX}* rows...`);
    await cleanupBenchmarkData(prisma);

    console.log(`[2/4] Seeding benchmark dataset...`);
    const seedStart = performance.now();
    const samples = await seedBenchmarkData(prisma, config);
    const seedMs = Math.round(performance.now() - seedStart);
    console.log(`      Seed completed in ${seedMs} ms.`);

    console.log(`[3/4] Running ANALYZE to refresh PostgreSQL planner statistics...`);
    await prisma.$executeRawUnsafe(`ANALYZE;`);

    console.log(`[4/4] Executing EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) on 6 core OTA queries...\n`);
    const results: QueryBenchmarkResult[] = [];

    results.push(
      await runExplainQuery(
        prisma,
        {
          id: "Q1",
          name: "Catalog multi-filter (Tour)",
          expectedIndex: "Tour_deleted_status_priceNewAdult_idx / position_idx",
        },
        `SELECT id, name, slug, "priceNewAdult", position
         FROM "Tour"
         WHERE deleted = false
           AND status = 'ACTIVE'::"RecordStatus"
           AND "priceNewAdult" BETWEEN $1 AND $2
         ORDER BY position ASC
         LIMIT 12`,
        [3_000_000, 10_000_000]
      )
    );

    results.push(
      await runExplainQuery(
        prisma,
        {
          id: "Q2",
          name: "Departure availability lookup (TourDeparture)",
          expectedIndex: "TourDeparture_tourId_status_departureDate_idx",
        },
        `SELECT id, code, "departureDate", "stockAdult", "priceNewAdult"
         FROM "TourDeparture"
         WHERE "tourId" = $1
           AND status = 'ACTIVE'::"RecordStatus"
           AND "departureDate" >= NOW()
         ORDER BY "departureDate" ASC`,
        [samples.sampleTourId]
      )
    );

    results.push(
      await runExplainQuery(
        prisma,
        {
          id: "Q3",
          name: "Expired unpaid seat-hold sweep (Order)",
          expectedIndex: "Order_status_paymentStatus_expiresAt_idx",
        },
        `SELECT id, code, "expiresAt"
         FROM "Order"
         WHERE status = 'INITIAL'::"OrderStatus"
           AND "paymentStatus" = 'UNPAID'::"PaymentStatus"
           AND "expiresAt" <= NOW()
         LIMIT 100`
      )
    );

    results.push(
      await runExplainQuery(
        prisma,
        {
          id: "Q4",
          name: "User order history (Order)",
          expectedIndex: "Order_userId_createdAt_idx",
        },
        `SELECT id, code, status, "paymentStatus", total, "createdAt"
         FROM "Order"
         WHERE "userId" = $1
         ORDER BY "createdAt" DESC
         LIMIT 20`,
        [samples.sampleUserId]
      )
    );

    results.push(
      await runExplainQuery(
        prisma,
        {
          id: "Q5",
          name: "Payment webhook idempotency & Order lookup",
          expectedIndex: "PaymentWebhookLog_eventId_key + Order_code_key",
        },
        `SELECT w.id AS webhook_id, o.id AS order_id, o.status, o."paymentStatus"
         FROM "PaymentWebhookLog" w
         JOIN "Order" o ON o.code = w."orderCode"
         WHERE w."eventId" = $1 AND o.code = $2`,
        [samples.sampleWebhookEventId, samples.sampleOrderCode]
      )
    );

    results.push(
      await runExplainQuery(
        prisma,
        {
          id: "Q6",
          name: "Admin AuditLog feed by targetType",
          expectedIndex: "AuditLog_targetType_targetId_createdAt_idx / createdAt_idx",
        },
        `SELECT id, "actorEmail", action, "targetType", "targetId", "createdAt"
         FROM "AuditLog"
         WHERE "targetType" = 'ORDER'
         ORDER BY "createdAt" DESC
         LIMIT 50`
      )
    );

    // Print Markdown-ready summary table
    console.log(
      "| Query | Description | Scan Nodes | Buffers (Hit/Read) | Plan (ms) | Exec (ms) |"
    );
    console.log("| --- | --- | --- | --- | --- | --- |");
    for (const r of results) {
      const scanSummary = r.scanNodes.join(" -> ") || "N/A";
      console.log(
        `| ${r.id} | ${r.name} | ${scanSummary} | ${r.sharedHitBlocks} / ${r.sharedReadBlocks} | ${r.planningTimeMs} | ${r.executionTimeMs} |`
      );
    }

    const seqScanQueries = results.filter((r) => r.hasSeqScan);
    console.log("");
    if (seqScanQueries.length > 0) {
      console.log(
        `Note: ${seqScanQueries.length} query/queries used Seq Scan (expected on tiny tables or low selectivity): ${seqScanQueries.map((q) => q.id).join(", ")}`
      );
    } else {
      console.log("All 6 core OTA queries executed using Index Scans (0 Seq Scans).");
    }
  } finally {
    if (!keepData) {
      console.log(`\nCleaning up ${BENCH_PREFIX}* benchmark rows...`);
      await cleanupBenchmarkData(prisma);
      console.log("Cleanup complete.");
    } else {
      console.log(`\n--keep-data set: preserving ${BENCH_PREFIX}* benchmark rows.`);
    }
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("\n[BENCHMARK ERROR]", error instanceof Error ? error.message : error);
  process.exit(1);
});
