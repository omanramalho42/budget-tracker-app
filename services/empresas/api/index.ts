import { handle } from "../src/app.js";

// Função única da Vercel: o vercel.json manda todas as rotas para cá
export const GET = handle;
export const PUT = handle;
export const DELETE = handle;
