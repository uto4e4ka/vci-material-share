import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { keycloakify } from "keycloakify/vite-plugin";
import tailwindcss from "@tailwindcss/vite";

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        react(),
        keycloakify({
            themeName: "materialshare",
            accountThemeImplementation: "none",
            // В docker-compose используется Keycloak 26, собираем только подходящий .jar
            keycloakVersionTargets: {
                "22-to-25": false,
                "all-other-versions": "materialshare-theme.jar"
            }
        }),
        tailwindcss(),
    ]
});
