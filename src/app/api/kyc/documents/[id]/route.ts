import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { AuthError } from "@/lib/services/auth.service";
import {
  deletePrivateKycDocument,
  readPrivateKycDocumentForOwner,
} from "@/lib/services/kyc.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const { document, buffer } = readPrivateKycDocumentForOwner({
      requestingUserId: auth.user.id,
      documentId: id,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": document.mimeType,
        "Content-Length": String(buffer.length),
        "Content-Disposition": `inline; filename="${document.originalFilename}"`,
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError("Não foi possível obter o documento.", 404);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = guardCsrfAndRateLimit(
    request,
    "kyc_doc_delete",
    20,
    60_000
  );
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const { ipAddress, userAgent } = getClientMeta(request);
    const result = deletePrivateKycDocument({
      requestingUserId: auth.user.id,
      documentId: id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonError(err.message, err.statusCode, { code: err.code });
    }
    return jsonError("Não foi possível remover o documento.", 400);
  }
}
