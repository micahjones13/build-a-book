import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { parseFileKey } from "@/lib/books/files";
import { findBook } from "@/lib/books/queries";
import { getFile } from "@/lib/storage";

const notFound = () => new Response("Not found", { status: 404 });

/** Serves a book's pictures to its owner. Everyone else gets the same 404. */
export async function GET(_: Request, { params }: RouteContext<"/api/files/[...key]">) {
  const key = (await params).key.join("/");
  const file = parseFileKey(key);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!file || !session || !(await findBook(session.user.id, file.bookId))) return notFound();
  try {
    return new Response(new Uint8Array(await getFile(key)), {
      headers: {
        "Content-Type": file.contentType,
        // Names are never reused, so a file never changes.
        "Cache-Control": "private, max-age=3600, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as Error).name === "NoSuchKey") return notFound();
    throw error;
  }
}
