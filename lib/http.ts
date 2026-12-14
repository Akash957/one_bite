import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function verifyOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const expected = process.env.APP_ORIGIN || new URL(req.url).origin;
  if (!origin || origin !== expected)
    throw new HttpError(403, "Please submit this request from the website.");
}
export function clientIp(req: Request): string {
  // Vercel sets x-vercel-forwarded-for and it cannot be spoofed there; fall
  // back to the standard proxy headers for other hosts.
  const forwarded =
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-forwarded-for") ||
    req.headers.get("x-real-ip") ||
    "";
  const first = forwarded.split(",")[0]?.trim() || "";
  return /^[0-9a-fA-F:.]{1,64}$/.test(first) ? first : "unknown";
}
export async function readBytes(req: Request, limit: number) {
  if (Number(req.headers.get("content-length")) > limit)
    throw new HttpError(413, "The file or request is too large.");
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, "A request body is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new HttpError(413, "The file or request is too large.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
export async function json(req: Request): Promise<unknown> {
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    throw new HttpError(415, "Send JSON content.");
  const data = await readBytes(req, 32768);
  try {
    return JSON.parse(data.toString("utf8"));
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
}
export function respond(work: () => Promise<unknown>, status = 200) {
  return (async () => {
    try {
      return Response.json(await work(), {
        status,
        headers: { "Cache-Control": "no-store" },
      });
    } catch (error) {
      let message = "The request could not be completed. Please try again.";
      let code = 500;
      if (error instanceof HttpError) {
        code = error.status;
        message = error.message;
      } else if (error instanceof z.ZodError) {
        code = 422;
        message = error.issues
          .map((i) => (i.path.join(".") || "Input") + " — " + i.message)
          .join(" ");
      } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2034") { code = 409; message = "Content changed during this operation. Refresh and retry."; }
        if (error.code === "P2025") {
          code = 404;
          message = "That record no longer exists.";
        }
        if (error.code === "P2002") {
          code = 409;
          message = "This URL or identifier is already in use.";
        }
        if (error.code === "P2003") {
          code = 409;
          message = "This record is in use. Update its references first.";
        }
      }
      if (code === 500)
        console.error(
          "Restaurant API request failed",
          error instanceof Error ? error.name : "UnknownError",
        );
      return Response.json(
        { error: message },
        { status: code, headers: { "Cache-Control": "no-store" } },
      );
    }
  })();
}
