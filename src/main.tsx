import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

// Sengaja tanpa <StrictMode>: efek ganda di mode dev akan membuat
// Peer dengan ID tetap dua kali dan saling bentrok.
createRoot(document.getElementById("root")!).render(<App />);
