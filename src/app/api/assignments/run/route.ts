import { prisma } from "@/lib/prisma";
import { runAssignment } from "@/lib/run-assignment";

export async function POST() {
  const summary = await runAssignment(prisma);
  return Response.json(summary);
}
