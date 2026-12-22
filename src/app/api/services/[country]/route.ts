import { json, withAccount } from "@/server/auth";
import { services } from "@/server/tmdb";

export function GET(request: Request, context: RouteContext<"/api/services/[country]">) {
  return withAccount(request, async () => {
    const { country } = await context.params;
    if (!/^[A-Z]{2}$/.test(country)) return json({ error: "Invalid country" }, 400);
    return json(await services(country));
  });
}
