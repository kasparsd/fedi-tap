import { mount } from "svelte";
import "./kit/tokens.css";
import App from "./gallery/App.svelte";

mount(App, { target: /** @type {HTMLElement} */ (document.getElementById("app")) });
