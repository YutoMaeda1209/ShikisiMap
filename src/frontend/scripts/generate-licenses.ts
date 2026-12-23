// Collects the licenses of the libraries the frontend and the backend ship
// with into public/licenses.json, which licenses.html shows.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { LibraryLicense } from "../src/api.ts";

const frontendDir = join(import.meta.dirname, "..");
const backendDir = join(frontendDir, "../backend");
const output = join(frontendDir, "public/licenses.json");
const inputs = [
  join(frontendDir, "package-lock.json"),
  join(backendDir, "go.sum"),
  join(import.meta.dirname, "licenses.tmpl"),
  import.meta.filename,
];

function run(command: string, args: string[], cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 2 ** 26 });
}

// Packages without a license file are reported with their README.
function readLicense(path: string | undefined): string {
  return path && /licen[sc]e|copying/i.test(basename(path)) ? readFileSync(path, "utf8").trim() : "";
}

function frontendLicenses(): LibraryLicense[] {
  const report: Record<string, { licenses: string | string[]; repository?: string; licenseFile?: string }> = JSON.parse(
    run("npx", ["license-checker-rseidelsohn", "--production", "--excludePrivatePackages", "--json"], frontendDir)
  );
  return Object.entries(report).map(([id, { licenses, repository, licenseFile }]) => {
    const separator = id.lastIndexOf("@");
    return {
      name: id.slice(0, separator),
      version: id.slice(separator + 1),
      license: [licenses].flat().join(", "),
      url: repository ?? `https://www.npmjs.com/package/${id.slice(0, separator)}`,
      text: readLicense(licenseFile),
    };
  });
}

function backendLicenses(): LibraryLicense[] {
  const report = run(
    "go",
    [
      "run",
      "github.com/google/go-licenses/v2@v2.0.1",
      "report",
      ".",
      "--ignore=github.com/YutoMaeda1209/ShikisiMap",
      `--template=${join(import.meta.dirname, "licenses.tmpl")}`,
    ],
    backendDir
  );
  return report
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, version, license, url, path] = line.split("\t");
      return { name, version, license, url: url.startsWith("https://") ? url : `https://${name}`, text: readLicense(path) };
    });
}

const isFresh = existsSync(output) && inputs.every((path) => statSync(path).mtimeMs < statSync(output).mtimeMs);
if (!isFresh) {
  const libraries = [...frontendLicenses(), ...backendLicenses()].sort((a, b) => a.name.localeCompare(b.name, "en"));
  writeFileSync(output, JSON.stringify(libraries));
  console.log(`Collected the licenses of ${libraries.length} libraries.`);
}
