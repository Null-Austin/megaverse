import fs from "node:fs";

const pkg = JSON.parse(
  fs.readFileSync("package.json", "utf8")
);

const version = `"${(pkg.version)} [Preview]"`;

fs.writeFileSync(
  "src/shared/version.ts",
  `export const version = ${version};\n`
);

console.log(`[Version] Updated to ${pkg.version}`);