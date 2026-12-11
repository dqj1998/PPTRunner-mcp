import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

interface PackageIdentity {
  name: string;
  version: string;
}

/** Identity read from package.json so `McpServer` and logs never drift from npm. */
export const PKG = require("../package.json") as PackageIdentity;
