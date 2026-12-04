import os from "node:os";
import path from "node:path";

/** Ports and database used only by the end-to-end tests, so they never touch your data. */
export const API_PORT = 8100;
export const WEB_PORT = 5174;
export const BASE_URL = `http://localhost:${WEB_PORT}`;
export const API_URL = `http://127.0.0.1:${API_PORT}`;
export const DB_FILE = path.join(os.tmpdir(), "accountable-e2e", "accountable.db");
export const DATABASE_URL = `sqlite:///${DB_FILE.replaceAll("\\", "/")}`;
export const REPO_ROOT = path.resolve(import.meta.dirname, "..");
