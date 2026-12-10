import { createServerFn } from "@tanstack/react-start";
import { uuidPattern } from "~/catalog";
import { readOperations } from "~/operations.server";

export const getOperations = createServerFn()
  .validator((input: { id?: string; offset?: number } | undefined) => ({
    id: typeof input?.id === "string" && uuidPattern.test(input.id) ? input.id : "",
    offset: typeof input?.offset === "number" && Number.isSafeInteger(input.offset) && input.offset >= 0 && input.offset <= 1_000_000
      ? input.offset : 0,
  }))
  .handler(({ data }) => readOperations(data.id, data.offset));
