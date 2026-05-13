import { getDatabase } from "@netlify/database";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema.js";

const client = getDatabase();
export const db = drizzle({ client, schema });
