import { z } from "zod";

export const ratings = z.object({
  ratings: z.array(
    z.object({
      source: z.string(),
      value: z.number().nullish(),
      votes: z.number().nullish(),
    }),
  ),
});

export const operation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({
    action: z.literal("finish"),
    ticket: z.string().min(1).max(4096),
    state: z.string().length(43),
    code: z.string().min(1).max(2048),
  }),
  z.object({ action: z.literal("disconnect") }),
  z.object({ action: z.literal("scores"), type: z.enum(["tv", "movie"]), id: z.int().positive() }),
]);

export type Operation = z.infer<typeof operation>;

export type Result =
  | { status: "authorize"; url: string; state: string; ticket: string }
  | { status: "connected"; ratings?: z.infer<typeof ratings>["ratings"] }
  | { status: "disabled" | "disconnected" | "expired" | "limited" | "unavailable" };
