import { createServer } from "node:http";
import { handle } from "./app.js";

// Servidor Node comum, para desenvolvimento ou hospedagem fora da Vercel
const port = Number(process.env.PORT) || 4100;
createServer(async (incoming, outgoing) => {
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(chunk);
  const response = await handle(
    new Request(`http://localhost:${port}${incoming.url}`, {
      method: incoming.method,
      headers: incoming.headers as Record<string, string>,
      ...(chunks.length && { body: Buffer.concat(chunks) }),
    }),
  );
  outgoing.writeHead(response.status, Object.fromEntries(response.headers));
  outgoing.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, () => console.log(`Empresas em http://localhost:${port}`));
