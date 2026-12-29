import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// El relayer público de Passkey Kit no envía cabeceras CORS, así que el
// navegador bloquea el envío de la transacción desde localhost/producción.
// Se expone como proxy mismo-origen "/relayer" (dev y preview); en
// producción el hosting debe publicar la misma ruta como reverse-proxy
// hacia ese worker, o el envío fee-sponsored seguirá bloqueado por CORS.
export default defineConfig(({ mode }) => {
  const apiOrigin = loadEnv(mode, process.cwd(), "OFELTA_").OFELTA_API_ORIGIN || "https://ofelta.arroz.dev";
  const relayerProxy = {
    "/api": { target: apiOrigin, changeOrigin: true },
    "/relayer": {
      target: "https://passkey-kit-relayer-proxy.sdf-ecosystem.workers.dev",
      changeOrigin: true,
      secure: true,
      rewrite: (path: string) => path.replace(/^\/relayer/, "") || "/",
    },
  };

  return {
    plugins: [react()],
    resolve: {
      // Generated Soroban bindings import the Node `buffer` builtin; point Vite
      // at the npm polyfill in dev (production bundling resolves it directly).
      alias: { buffer: "buffer/" },
    },
    server: { host: "127.0.0.1", port: 5173, proxy: relayerProxy },
    preview: { proxy: relayerProxy },
  };
});
