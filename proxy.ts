import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Skip static assets, images and OCR runtime files.
    "/((?!_next/static|_next/image|favicon.ico|tesseract/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|wasm|traineddata)$).*)",
  ],
};
