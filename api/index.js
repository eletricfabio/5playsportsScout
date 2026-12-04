// server/vercelEntry.ts
import { createRequire } from "node:module";
var cachedApp = null;
function normalizeVercelApiRequestUrl(req) {
  if (req.url)
    try {
      let parsed = new URL(req.url, "http://localhost"), rewrittenPath = parsed.searchParams.get("__path");
      if (rewrittenPath !== null) {
        parsed.searchParams.delete("__path");
        let cleaned = rewrittenPath.replace(/^\/+/, "");
        (parsed.pathname === "/api/index" || parsed.pathname === "/api") && cleaned && cleaned !== "index" && (parsed.pathname = cleaned.startsWith("api/") ? `/${cleaned}` : `/api/${cleaned}`);
        let qs = parsed.searchParams.toString();
        req.url = `${parsed.pathname}${qs ? `?${qs}` : ""}`;
      }
    } catch {
    }
}
async function loadCreateApiApp() {
  return createRequire(import.meta.url)("./_app.cjs").createApiApp;
}
async function vercelApiHandler(req, res) {
  try {
    normalizeVercelApiRequestUrl(req), cachedApp || (cachedApp = (await loadCreateApiApp())({ attachErrorHandler: !0 })), await new Promise((resolve) => {
      let settled = !1, done = () => {
        settled || (settled = !0, res.off("finish", done), res.off("close", done), res.off("error", done), resolve());
      };
      res.once("finish", done), res.once("close", done), res.once("error", done), cachedApp(req, res);
    });
  } catch (err) {
    if (console.error("[Vercel API Boot Error]", err), !res.headersSent) {
      let rawMessage = err instanceof Error ? err.message.split(`
`)[0].trim() : "Erro interno ao inicializar a API do 5Play Sports Scout.", message = rawMessage.includes("/") || rawMessage.includes("\\") ? "Falha ao inicializar a fun\xE7\xE3o serverless da API. Verifique os logs da Vercel e as vari\xE1veis de ambiente." : rawMessage;
      res.statusCode = 500, res.setHeader("Content-Type", "application/json; charset=utf-8"), res.end(
        JSON.stringify({
          error: {
            code: "SERVER_BOOT_ERROR",
            message
          }
        })
      );
    }
  }
}
export {
  vercelApiHandler as default
};
