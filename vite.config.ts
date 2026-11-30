import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: "/Travel-Planner/",
  build: {
    outDir: "dist",
    assetsDir: "assets",
    // Firestore SDK(실시간 구독 + 오프라인 캐시)가 단독으로 약 750KB라 경고 기준을 올린다.
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // 앱 코드가 바뀌어도 Firebase는 브라우저 캐시를 그대로 쓰도록 분리
        manualChunks: { firebase: ["firebase/app", "firebase/firestore"] },
      },
    },
  },
});
