import { neon } from "@neondatabase/serverless";

/** Server-only handle to the business's database. */
export const sql = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set: call create_database first.");
  return neon(url);
};
