import { createApp } from "vue";
import App from "./App.vue";
import { register } from "./update.js";
import "@fontsource/anton/400.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./style.css";

createApp(App).mount("#app");

if (import.meta.env.PROD && "serviceWorker" in navigator) window.addEventListener("load", register);
