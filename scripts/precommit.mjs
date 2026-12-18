#!/usr/bin/env node
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import chalk from "chalk";
import { Listr } from "listr2";
import notifier from "node-notifier";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STATS_PATH = join(ROOT, ".git", "precommit-stats.json");

/** Brand name from src/config/site.config.ts (read as text — this script can't import TS). */
function readAppName() {
  try {
    const source = readFileSync(join(ROOT, "src", "config", "site.config.ts"), "utf8");
    return source.match(/^\s*name:\s*['"`]([^'"`]+)['"`]/m)?.[1] || "App";
  } catch {
    return "App";
  }
}
const APP_NAME = readAppName();
const FORCE = process.env.PRECOMMIT_FORCE === "1";
const NOTIFY = process.env.PRECOMMIT_NOTIFY !== "0";

const TIPS = [
  "Small commits are easier to review — and easier to roll back.",
  "A green build today saves a firefight tomorrow.",
  "Migrations first, features second: keep schema and code in sync.",
  "If tests catch it now, users never see it.",
  "Slow is smooth, smooth is fast — wait for the checks.",
  "Your future self reads this commit at 2am. Be kind.",
  "Type errors are free; production bugs are expensive.",
  "Healthy code, healthy team.",
];

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd || ROOT,
      env: process.env,
      shell: true,
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }

      const output = [stdout, stderr].filter(Boolean).join("\n").trim();
      const error = new Error(output || `${command} ${args.join(" ")} failed`);
      error.output = output;
      reject(error);
    });
  });
}

function formatDuration(ms) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function loadStats() {
  try {
    if (!existsSync(STATS_PATH)) return null;
    return JSON.parse(readFileSync(STATS_PATH, "utf8"));
  } catch {
    return null;
  }
}

function saveStats(stats) {
  try {
    mkdirSync(dirname(STATS_PATH), { recursive: true });
    writeFileSync(STATS_PATH, JSON.stringify(stats, null, 2));
  } catch {
    // Non-fatal: stats are a nice-to-have.
  }
}

function notifyDesktop({ success, totalMs, skippedCount, ranCount }) {
  if (!NOTIFY) return;

  try {
    notifier.notify({
      title: success ? `${APP_NAME} · gate open` : `${APP_NAME} · gate closed`,
      message: success
        ? `Checks passed in ${formatDuration(totalMs)} (${ranCount} ran, ${skippedCount} skipped). Commit continuing.`
        : "Pre-commit checks failed. Commit blocked — check the terminal.",
      sound: !success,
      wait: false,
      timeout: 5,
    });
  } catch {
    // Desktop notifications are optional.
  }
}

async function getStagedSummary() {
  try {
    const { stdout: nameStatus } = await run("git", [
      "diff",
      "--cached",
      "--name-status",
    ]);
    const { stdout: numstat } = await run("git", [
      "diff",
      "--cached",
      "--numstat",
    ]);

    const files = nameStatus
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [status, ...rest] = line.split("\t");
        return { status, path: rest.join("\t") };
      });

    let added = 0;
    let deleted = 0;
    for (const line of numstat.trim().split("\n").filter(Boolean)) {
      const [a, d] = line.split("\t");
      if (a !== "-") added += Number(a) || 0;
      if (d !== "-") deleted += Number(d) || 0;
    }

    return { files, added, deleted };
  } catch {
    return { files: [], added: 0, deleted: 0 };
  }
}

async function getChangedPaths() {
  const paths = new Set();

  try {
    const { stdout: vsHead } = await run("git", [
      "diff",
      "--name-only",
      "HEAD",
    ]);
    for (const line of vsHead.trim().split("\n").filter(Boolean)) {
      paths.add(line);
    }
  } catch {
    // Empty repo / first commit — treat as full check.
    return null;
  }

  try {
    const { stdout: staged } = await run("git", [
      "diff",
      "--cached",
      "--name-only",
    ]);
    for (const line of staged.trim().split("\n").filter(Boolean)) {
      paths.add(line);
    }
  } catch {
    // ignore
  }

  try {
    const { stdout: untracked } = await run("git", [
      "ls-files",
      "--others",
      "--exclude-standard",
    ]);
    for (const line of untracked.trim().split("\n").filter(Boolean)) {
      paths.add(line);
    }
  } catch {
    // ignore
  }

  return [...paths];
}

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next" || entry === ".next-dev" || entry === ".git") {
      continue;
    }
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function hashPaths(globsAsPredicates) {
  const hash = createHash("sha256");
  const files = walkFiles(ROOT)
    .map((abs) => relative(ROOT, abs).replaceAll("\\", "/"))
    .filter((rel) => globsAsPredicates.some((fn) => fn(rel)))
    .sort();

  for (const rel of files) {
    hash.update(rel);
    hash.update("\0");
    try {
      hash.update(readFileSync(join(ROOT, rel)));
    } catch {
      hash.update("missing");
    }
    hash.update("\0");
  }

  return hash.digest("hex");
}

const isSchema = (p) => p === "prisma/schema.prisma";
const isMigration = (p) => p.startsWith("prisma/migrations/");
const isPrisma = (p) => p.startsWith("prisma/");
const isLockfile = (p) =>
  p === "package.json" ||
  p === "pnpm-lock.yaml" ||
  p === "package-lock.json" ||
  p === "yarn.lock";
const isAppSource = (p) =>
  p.startsWith("src/") ||
  p.startsWith("public/") ||
  p.startsWith("scripts/") ||
  /^(next\.config\.|tsconfig|postcss\.config|tailwind\.config|eslint\.config|middleware\.)/.test(
    p,
  ) ||
  isPrisma(p) ||
  isLockfile(p);
const isTestRelated = (p) =>
  /\.(test|spec)\.[jt]sx?$/.test(p) ||
  p.includes("__tests__/") ||
  p.startsWith("jest.config") ||
  isAppSource(p);
const isMobileSource = (p) => p.startsWith("mobile/");

function pickTip() {
  const day = Math.floor(Date.now() / 86_400_000);
  return TIPS[day % TIPS.length];
}

function progressBar(done, total, width = 16) {
  const filled = Math.round((done / Math.max(total, 1)) * width);
  const empty = width - filled;
  return chalk.cyan("█".repeat(filled)) + chalk.dim("░".repeat(empty));
}

function compareLine(currentMs, previousMs) {
  if (!previousMs) return chalk.dim("first timed run");
  const delta = currentMs - previousMs;
  if (Math.abs(delta) < 500) return chalk.dim("same pace as last run");
  if (delta < 0) {
    return chalk.green(`↑ ${formatDuration(Math.abs(delta))} faster than last`);
  }
  return chalk.yellow(`↓ ${formatDuration(delta)} slower than last`);
}

function planSteps(changedPaths, stats) {
  const fingerprints = {
    generate: hashPaths([isSchema, isLockfile]),
    migrate: hashPaths([isMigration, isSchema]),
    build: hashPaths([isAppSource]),
    test: hashPaths([isTestRelated]),
    mobile: hashPaths([isMobileSource]),
  };

  const last = stats?.fingerprints ?? {};
  const failedAfterSuccess =
    stats?.lastFailAt &&
    stats?.lastSuccessAt &&
    new Date(stats.lastFailAt) > new Date(stats.lastSuccessAt);

  const canSkip = Boolean(stats?.lastSuccessAt) && !FORCE && !failedAfterSuccess;

  let needGenerate = true;
  let needMigrate = true;
  let needBuild = true;
  let needTest = true;
  let needMobile = true;

  if (canSkip && changedPaths) {
    const touched = (pred) => changedPaths.some(pred);

    needGenerate = touched(isSchema) || touched(isLockfile);
    needMigrate = touched(isMigration);
    needBuild = touched(isAppSource);
    needTest = touched(isTestRelated);
    needMobile = touched(isMobileSource);

    // Fingerprint safety net: identical content as last green run → skip.
    if (fingerprints.generate === last.generate) needGenerate = false;
    if (fingerprints.migrate === last.migrate) needMigrate = false;
    if (fingerprints.build === last.build) needBuild = false;
    if (fingerprints.test === last.test) needTest = false;
    if (fingerprints.mobile === last.mobile) needMobile = false;
  }

  // Cascade: schema/migrate work implies downstream checks.
  if (needMigrate) needGenerate = true;
  if (needGenerate || needMigrate) {
    needBuild = true;
    needTest = true;
  }
  if (needBuild) needTest = true;

  // If ONLY mobile files changed (and no web app sources changed), skip web build & tests
  if (
    canSkip &&
    changedPaths &&
    changedPaths.some(isMobileSource) &&
    !changedPaths.some((p) => isAppSource(p) || isTestRelated(p) || isPrisma(p) || isLockfile(p))
  ) {
    needGenerate = false;
    needMigrate = false;
    needBuild = false;
    needTest = false;
  }

  // Pure docs / no relevant changes after a green run → skip everything.
  if (
    canSkip &&
    changedPaths &&
    !changedPaths.some(
      (p) => isAppSource(p) || isTestRelated(p) || isPrisma(p) || isLockfile(p) || isMobileSource(p),
    )
  ) {
    needGenerate = false;
    needMigrate = false;
    needBuild = false;
    needTest = false;
    needMobile = false;
  }

  return {
    fingerprints,
    steps: [
      {
        id: "generate",
        title: "Generate Prisma Client",
        skip: !needGenerate,
        skipReason: "schema unchanged",
        run: () => run("pnpm", ["exec", "prisma", "generate"]),
      },
      {
        id: "migrate",
        title: "Apply database migrations",
        skip: !needMigrate,
        skipReason: "no migration changes",
        run: () => run("pnpm", ["exec", "prisma", "migrate", "deploy"]),
      },
      {
        id: "build",
        title: "Build Next.js app",
        skip: !needBuild,
        skipReason: "app sources unchanged",
        run: () => run("pnpm", ["exec", "next", "build"]),
      },
      {
        id: "test",
        title: "Run tests",
        skip: !needTest,
        skipReason: "tests/sources unchanged",
        run: () => run("pnpm", ["test"]),
      },
      {
        id: "mobile-tsc",
        title: "Check Mobile TypeScript (mobile/)",
        skip: !needMobile,
        skipReason: "mobile files unchanged",
        run: () => run("npx", ["--no", "tsc", "--noEmit"], { cwd: join(ROOT, "mobile") }),
      },
    ],
  };
}

const stats = loadStats();
const staged = await getStagedSummary();
const changedPaths = await getChangedPaths();
const { steps, fingerprints } = planSteps(changedPaths, stats);
const startedAt = Date.now();
const stepDurations = { ...(stats?.steps ?? {}) };
const runnable = steps.filter((s) => !s.skip);
const skipped = steps.filter((s) => s.skip);

console.log();
console.log(
  chalk.bold.cyan(`  ◆ ${APP_NAME}`) + chalk.dim("  ·  pre-commit gate"),
);
console.log(chalk.dim("  ────────────────────────────────────────"));

if (staged.files.length) {
  const preview = staged.files
    .slice(0, 4)
    .map((f) => `${chalk.yellow(f.status)} ${chalk.white(f.path)}`)
    .join(chalk.dim(" · "));
  const more =
    staged.files.length > 4
      ? chalk.dim(` +${staged.files.length - 4} more`)
      : "";
  console.log(
    `  ${chalk.bold(staged.files.length)} file${staged.files.length === 1 ? "" : "s"}` +
      chalk.dim("  ·  ") +
      chalk.green(`+${staged.added}`) +
      " " +
      chalk.red(`-${staged.deleted}`),
  );
  console.log(`  ${preview}${more}`);
} else {
  console.log(chalk.dim("  No staged file summary available"));
}

const etaMs = runnable.reduce(
  (sum, step) => sum + (stats?.steps?.[step.title] ?? 0),
  0,
);

if (FORCE) {
  console.log(chalk.yellow("  PRECOMMIT_FORCE=1") + chalk.dim(" — running every check"));
} else {
  console.log(
    chalk.dim("  plan  ") +
      chalk.white(`${runnable.length} run`) +
      chalk.dim(" / ") +
      chalk.white(`${skipped.length} skip`) +
      (etaMs
        ? chalk.dim("  ·  ETA ~") + chalk.white(formatDuration(etaMs))
        : "") +
      (stats?.streak
        ? chalk.dim("  ·  ") + chalk.dim(`streak ${stats.streak}`)
        : ""),
  );
}

if (skipped.length) {
  console.log(
    chalk.dim("  skip  ") +
      skipped.map((s) => `${s.title} (${s.skipReason})`).join(chalk.dim(" · ")),
  );
}

console.log(chalk.dim("  tip   ") + chalk.italic(pickTip()));
console.log(chalk.dim("  ────────────────────────────────────────\n"));

if (runnable.length === 0) {
  const totalMs = Date.now() - startedAt;
  const streak = (stats?.streak ?? 0) + 1;
  saveStats({
    ...(stats ?? {}),
    lastTotalMs: totalMs,
    bestTotalMs: Math.min(totalMs, stats?.bestTotalMs ?? totalMs),
    streak,
    lastSuccessAt: new Date().toISOString(),
    fingerprints,
    steps: stepDurations,
  });

  console.log(
    chalk.green.bold("  ✓ Gate open") +
      chalk.dim(" — nothing relevant changed, smart skip"),
  );
  console.log(
    chalk.dim(`  ${formatDuration(totalMs)}  ·  streak ${streak}  ·  commit continuing`),
  );
  console.log();
  notifyDesktop({
    success: true,
    totalMs,
    skippedCount: skipped.length,
    ranCount: 0,
  });
  process.exit(0);
}

const tasks = new Listr(
  steps.map((step, index) => ({
    title: `${chalk.dim(`${index + 1}/${steps.length}`)} ${step.title}`,
    skip: step.skip
      ? () => `${step.skipReason}`
      : undefined,
    task: async (_, task) => {
      const stepStarted = Date.now();
      const ticker = setInterval(() => {
        const elapsed = formatDuration(Date.now() - stepStarted);
        const doneCount = steps
          .slice(0, index)
          .filter((s) => !s.skip).length;
        const bar = progressBar(doneCount, runnable.length);
        task.title = `${bar} ${chalk.dim(`${index + 1}/${steps.length}`)} ${step.title} ${chalk.cyan(elapsed)}`;
      }, 200);

      try {
        await step.run();
      } finally {
        clearInterval(ticker);
      }

      const duration = Date.now() - stepStarted;
      stepDurations[step.title] = duration;
      const lastStep = stats?.steps?.[step.title];
      const deltaHint = lastStep
        ? ` · ${compareLine(duration, lastStep)}`
        : "";
      const doneCount = steps.slice(0, index + 1).filter((s) => !s.skip).length;
      task.title = `${progressBar(doneCount, runnable.length)} ${chalk.dim(`${index + 1}/${steps.length}`)} ${step.title} ${chalk.dim(`(${formatDuration(duration)})`)}${deltaHint}`;
    },
  })),
  {
    concurrent: false,
    exitOnError: true,
    rendererOptions: {
      collapseErrors: false,
      showErrorMessage: true,
      suffixSkips: true,
    },
  },
);

try {
  await tasks.run();
  const totalMs = Date.now() - startedAt;
  const previous = stats?.lastTotalMs;
  const best = Math.min(totalMs, stats?.bestTotalMs ?? totalMs);
  const streak = (stats?.streak ?? 0) + 1;

  saveStats({
    lastTotalMs: totalMs,
    bestTotalMs: best,
    streak,
    lastSuccessAt: new Date().toISOString(),
    fingerprints,
    steps: stepDurations,
  });

  const isPersonalBest =
    !previous || totalMs <= (stats?.bestTotalMs ?? previous);

  console.log();
  console.log(
    chalk.green.bold("  ✓ Gate open") + chalk.dim(" — commit continuing"),
  );
  console.log(
    chalk.dim("  ") +
      chalk.white(formatDuration(totalMs)) +
      chalk.dim("  ·  ") +
      compareLine(totalMs, previous) +
      chalk.dim("  ·  ") +
      chalk.dim(`streak ${streak}`) +
      chalk.dim(`  ·  ${runnable.length} ran / ${skipped.length} skipped`) +
      (isPersonalBest ? chalk.yellow("  ·  ★ personal best") : ""),
  );
  console.log();

  notifyDesktop({
    success: true,
    totalMs,
    skippedCount: skipped.length,
    ranCount: runnable.length,
  });
} catch (error) {
  const failedStats = loadStats() ?? {};
  saveStats({
    ...failedStats,
    streak: 0,
    lastFailAt: new Date().toISOString(),
  });

  console.log();
  console.log(
    chalk.red.bold("  ✗ Gate closed") + chalk.dim(" — commit blocked"),
  );
  console.log(
    chalk.dim("  Fix the error below, then try again. Streak reset."),
  );

  if (error?.output || error?.message) {
    console.log();
    console.log(chalk.dim("─── failure output ───"));
    console.log(error.output || error.message);
    console.log(chalk.dim("──────────────────────"));
  }
  console.log();

  notifyDesktop({
    success: false,
    totalMs: Date.now() - startedAt,
    skippedCount: skipped.length,
    ranCount: runnable.length,
  });

  process.exit(1);
}
