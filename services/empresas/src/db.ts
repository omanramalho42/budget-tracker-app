import pg from "pg";

let pool: pg.Pool | undefined;

export function db() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL não configurada");
    // poucas conexões por instância: na Vercel podem existir várias
    pool = new pg.Pool({
      connectionString,
      max: 3,
      connectionTimeoutMillis: 5_000,
    });
    pool.on("error", () => console.error("Conexão ociosa com o banco caiu"));
  }
  return pool;
}
