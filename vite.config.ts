import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Poker Trainer OOP",
        short_name: "PokerTrainer",
        description: "Práctica de estrategia 3bet Pot y rangos",
        theme_color: "#121212",
        background_color: "#121212",
        display: "standalone", // Hace que en Android se abra sin barra de Chrome
        icons: [
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
      },
    }),
  ],
});
