/** Pi front end for a local Basalt router. This extension never loads or evicts a model directly. */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { performance } from "node:perf_hooks";

type Row = { id: string; status?: string | { value?: string } };
const validID = /^[a-zA-Z0-9][a-zA-Z0-9_./-]{0,95}$/;
const showState = (row: Row) => {
  const s = typeof row.status === "string" ? row.status : row.status?.value;
  return s && /^[a-z_-]{1,24}$/i.test(s) ? s : "unknown";
};

async function models(): Promise<Row[]> {
  const url = new URL(process.env.PI_BASALT_URL + "/models");
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !process.env.BASALT_API_KEY)
    throw new Error("Missing local tunnel");
  const res = await fetch(url, {
    headers: { Authorization: "Bearer " + process.env.BASALT_API_KEY },
    redirect: "error", signal: AbortSignal.timeout(5500)
  });
  if (!res.ok) throw new Error("Router unavailable");
  const body = await res.json() as { data: Row[] };
  return body.data.filter(m => typeof m?.id === "string" && validID.test(m.id));
}

export default function basalt(pi: ExtensionAPI) {
  let started = 0;
  let last = "";
  function footer(ctx: { hasUI: boolean; ui: { setStatus(id: string, text?: string): void } }) {
    if (ctx.hasUI) ctx.ui.setStatus("basalt", "Basalt  /basalt  ·  /resume" + last);
  }
  pi.on("session_start", (_e, ctx) => { last = ""; footer(ctx); });
  pi.on("model_select", (_e, ctx) => { last = ""; footer(ctx); });
  pi.on("agent_start", (_e, ctx) => {
    started = performance.now();
    if (ctx.hasUI) ctx.ui.setStatus("basalt", "Basalt  ·  working");
  });
  pi.on("agent_end", (_e, ctx) => {
    if (started) last = "  ·  last turn " + ((performance.now() - started) / 1000).toFixed(1) + "s";
    started = 0;
    footer(ctx);
  });
  pi.registerCommand("basalt", {
    description: "Show live models and select one for the next request. /basalt status shows the router state.",
    async handler(args, ctx) {
      if (!ctx.hasUI) return;
      const arg = args.trim();
      let rows: Row[];
      try { rows = await models(); }
      catch {
        ctx.ui.notify("Cannot reach Basalt. Check the tunnel with pi basalt status.", "error");
        return;
      }
      const choices = rows.filter(r => ctx.modelRegistry.find("basalt", r.id));
      const label = (r: Row) => (ctx.model?.provider === "basalt" && ctx.model.id === r.id ? "• " : "  ")
        + r.id.padEnd(22) + "  " + showState(r);
      if (arg === "status") {
        ctx.ui.notify(["Basalt   • selected in Pi", ...rows.map(label)].join("\n"), "info");
        return;
      }
      if (!choices.length) return ctx.ui.notify("No registered Basalt models found.", "warning");
      if (!ctx.isIdle() || ctx.hasPendingMessages())
        return ctx.ui.notify("Finish the current turn before switching models.", "warning");
      const labels = choices.map(label);
      const pick = arg || await ctx.ui.select("Basalt   • selected in Pi   ·   loads on next turn", labels);
      if (!pick) return;
      const row = arg ? choices.find(r => r.id === arg) : choices[labels.indexOf(pick)];
      const target = row && ctx.modelRegistry.find("basalt", row.id);
      if (!target) return ctx.ui.notify("Unknown model. Run /basalt to see available aliases.", "warning");
      if (!ctx.isIdle() || ctx.hasPendingMessages()) return ctx.ui.notify("A new turn started. Try again when idle.", "warning");
      if (await pi.setModel(target)) {
        ctx.ui.notify(target.id + " selected for the next turn. This chat keeps its history.", "info");
      } else ctx.ui.notify("Pi could not select " + target.id, "error");
    }
  });
}
