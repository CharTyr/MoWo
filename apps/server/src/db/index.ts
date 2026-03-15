import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

const connectionString = process.env.DATABASE_URL ?? 'postgres://mowo:mowo_dev@localhost:5432/mowo';

const sql = postgres(connectionString, { max: 10 });
export const db = drizzle(sql, { schema });
export { schema };
