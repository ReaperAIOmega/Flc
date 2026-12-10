/** These legacy checks delete rate-limit rows. Never run on the business database. */
export const integrationTarget = (): string => {
  if (process.env.ISOLATED_TEST_DATABASE !== "1" || !process.env.CHECK_BASE_URL || !process.env.DATABASE_URL) {
    throw new Error("Integration checks require ISOLATED_TEST_DATABASE=1, CHECK_BASE_URL and a disposable DATABASE_URL. Do not use production.");
  }
  return new URL(process.env.CHECK_BASE_URL).origin;
};
