const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = __dirname;
const sourceContent = path.join(root, "content");

function setRenderNever(frontMatter) {
  const lines = frontMatter.split(/\r?\n/);
  const buildStart = lines.findIndex((line) => line.trim() === "[build]");

  if (buildStart === -1) {
    return `${frontMatter.trimEnd()}\n\n[build]\n  render = "never"\n`;
  }

  let buildEnd = lines.findIndex(
    (line, index) => index > buildStart && /^\s*\[.+\]\s*(?:#.*)?$/.test(line),
  );
  if (buildEnd === -1) buildEnd = lines.length;

  const renderLine = lines.findIndex(
    (line, index) => index > buildStart && index < buildEnd && /^\s*render\s*=/.test(line),
  );

  if (renderLine === -1) {
    lines.splice(buildStart + 1, 0, '  render = "never"');
  } else {
    lines[renderLine] = '  render = "never"';
  }

  return `${lines.join("\n")}\n`;
}

function markEmptyMusicPages(contentDir) {
  const musicDir = path.join(contentDir, "music");
  if (!fs.existsSync(musicDir)) return 0;

  let updated = 0;
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(file);
        continue;
      }
      if (!entry.isFile() || !entry.name.endsWith(".md") || entry.name === "_index.md") continue;

      const text = fs.readFileSync(file, "utf8");
      if (!text.startsWith("+++")) continue;

      const parts = text.split("+++", 3);
      if (parts.length !== 3 || parts[0].trim() || parts[2].trim()) continue;

      fs.writeFileSync(file, `+++${setRenderNever(parts[1])}+++${parts[2]}`, "utf8");
      updated += 1;
    }
  };

  visit(musicDir);
  return updated;
}

const temporaryDir = fs.mkdtempSync(path.join(os.tmpdir(), "hugo-content-"));
const contentDir = path.join(temporaryDir, "content");

try {
  fs.cpSync(sourceContent, contentDir, { recursive: true });
  const updated = markEmptyMusicPages(contentDir);
  if (updated) {
    console.log(`Skipping standalone output for ${updated} empty music page(s).`);
  }

  const hugoArgs = ["--contentDir", contentDir, ...process.argv.slice(2)];
  if (process.argv.length === 2) hugoArgs.push("--minify");

  const result = spawnSync("hugo", hugoArgs, {
    cwd: root,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(temporaryDir, { recursive: true, force: true });
}
