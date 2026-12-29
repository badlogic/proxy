import assert from "node:assert";
import { type ChildProcess, spawn } from "node:child_process";
import { after, before, describe, it } from "node:test";

describe("Allowed targets", () => {
   let server: ChildProcess;
   const url = "http://localhost:3000";

   before(async () => {
      const env: NodeJS.ProcessEnv = { ...process.env, PORT: "3000" };
      delete env.PROXY_ALLOWED_HOSTS;
      server = spawn(process.execPath, ["--import", "tsx", "src/backend/server.ts"], { env });
      await new Promise<void>((resolve) => {
         server.stdout?.on("data", (data) => {
            if (data.toString().includes("API server running")) resolve();
         });
      });
   });

   after(() => {
      server.kill();
   });

   it("forwards to nothing but https on the listed hosts", async () => {
      const targets = [
         "http://localhost:3000/api/health",
         "http://169.254.169.254/",
         "https://example.com/",
         "http://api.openai.com/",
         "https://api.openai.com:8443/",
         "https://api.openai.com@example.com/",
         "https://api.openai.com.example.com/",
      ];
      for (const target of targets) {
         const requests = [
            fetch(`${url}/proxy?url=${encodeURIComponent(target)}`),
            fetch(`${url}/proxy?target=${encodeURIComponent(target)}`),
            fetch(`${url}/proxy?encoded=true&url=${encodeURIComponent(btoa(target))}`),
            fetch(`${url}/proxy`, { headers: { "x-proxy-target": target } }),
         ];
         for (const response of await Promise.all(requests)) assert.strictEqual(response.status, 403, target);
      }
   });
});
