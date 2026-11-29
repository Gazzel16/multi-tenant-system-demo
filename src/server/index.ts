import "dotenv/config";
import { createApp } from "./app";

const port = Number(process.env.API_PORT ?? 4000);
const host = process.env.API_HOST ?? "127.0.0.1";
const server = createApp().listen(port, host, () =>
  console.log(`System Demo API listening on http://${host}:${port}`),
);

function shutdown() {
  server.close(async () => {
    const { closeDatabase } = await import("./lib/database");
    await closeDatabase();
    process.exit(0);
  });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
