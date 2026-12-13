// Single entry point so the test command works on Node 20 and 22 without shell globs.
import "./scaffold.test.mjs";
import "./session-fixtures.test.mjs";
import "./contract.test.mjs";
import "./registry.test.mjs";
import "./bridge.test.mjs";
import "./directives.test.mjs";
import "./format.test.mjs";
import "./mcp.e2e.test.mjs";
