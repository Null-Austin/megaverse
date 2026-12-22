import fs from "node:fs";

const pkg = JSON.parse(
  fs.readFileSync("package.json", "utf8")
);

fs.writeFileSync(
  "src/shared/version.ts",
  `export const version = ${JSON.stringify(pkg.version)};\n`
);

console.log(`[Version] Updated to ${pkg.version}`);