import "./styles.css";
import { PerspectiveApplication } from "./app/PerspectiveApplication";

const root = document.querySelector<HTMLElement>("#app");

if (!root) {
  throw new Error("Application root #app was not found.");
}

const app = new PerspectiveApplication(root);
void app.start();

