import ts from "typescript";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [
  ["apps/api/src/app.ts", ""],
  ["apps/api/src/auth/routes.ts", "/api/v1/auth"],
  ["apps/api/src/whatsapp/routes.ts", "/api/v1/whatsapp"],
  ["apps/api/src/whatsapp/conversations.ts", "/api/v1"],
  ["apps/api/src/ai/routes.ts", "/api/v1"],
  ["apps/api/src/marketing/routes.ts", "/api/v1"],
];
const publicRoutes = new Set(["GET /health", "POST /api/v1/auth/signup", "POST /api/v1/auth/login", "POST /api/v1/auth/refresh", "POST /api/v1/auth/logout", "GET /api/v1/whatsapp/webhook", "POST /api/v1/whatsapp/webhook"]);
let unsafe = false;
// New route modules must be explicitly added with their registered prefix.
const known = new Set(files.map(([file]) => path.resolve(root, file)));
function inspectUnknown(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const name = path.join(directory, entry.name);
    if (entry.isDirectory()) inspectUnknown(name);
    else if (name.endsWith(".ts") && !known.has(name)) {
      const source = ts.createSourceFile(name, readFileSync(name, "utf8"), ts.ScriptTarget.Latest, true);
      const visit = (node) => {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.expression.getText(source) === "app" && ["get", "post", "put", "patch", "delete", "route"].includes(node.expression.name.text)) { console.error(`Review newly discovered route module: ${path.relative(root, name)}`); unsafe = true; }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
  }
}
inspectUnknown(path.join(root, "apps/api/src"));
for (const [file, prefix] of files) {
  const source = ts.createSourceFile(file, readFileSync(path.join(root, file), "utf8"), ts.ScriptTarget.Latest, true);
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.expression.getText(source) === "app") {
      const method = node.expression.name.text.toUpperCase();
      if (["GET", "POST", "PUT", "PATCH", "DELETE", "ROUTE"].includes(method)) {
        const first = node.arguments[0];
        if (method === "ROUTE" || !first || !ts.isStringLiteral(first)) { console.error(`Review dynamic route in ${file}`); unsafe = true; }
        else {
          const route = `${method} ${prefix}${first.text}`;
          const options = node.arguments[1];
          const authenticated = options && ts.isObjectLiteralExpression(options) && options.properties.some((property) => ts.isPropertyAssignment(property) && property.name.getText(source) === "onRequest" && ts.isArrayLiteralExpression(property.initializer) && property.initializer.elements.some((element) => element.getText(source) === "app.authenticate"));
          const allowed = publicRoutes.has(route);
          console.log(`${route} ${allowed ? "PUBLIC" : authenticated ? "AUTH" : "UNPROTECTED"}`);
          if (!allowed && !authenticated) unsafe = true;
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}
if (unsafe) process.exitCode = 1;
