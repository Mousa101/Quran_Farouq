import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";
import { setupNativeApp } from "@/lib/nativeApp";

setupNativeApp(); // لا يفعل شيئًا خارج تطبيق أندرويد

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// تطبيق قابل للتثبيت (PWA). العامل يجلب من الشبكة أولًا دائمًا فلا يعرض نسخة قديمة؛
// لا نسجّله على localhost حتى لا يتدخل في التطوير المحلي.
if ("serviceWorker" in navigator && !["localhost", "127.0.0.1"].includes(window.location.hostname)) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch(() => {});
  });
}
