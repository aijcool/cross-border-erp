import { ApprovalDocumentType, Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { json } from "@/lib/http";
import { errorResponse } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.FINANCE, Role.MANAGER);
    const params = new URL(request.url).searchParams;
    const documentType = params.get("documentType");
    const parsedType = documentType ? z.nativeEnum(ApprovalDocumentType).parse(documentType) : undefined;
    const documentId = params.get("documentId");
    if (documentId) z.string().uuid().parse(documentId);
    const where: Prisma.ApprovalLogWhereInput = {
      tenantId: auth.tenantId,
      ...(parsedType ? { documentType: parsedType } : {}),
      ...(documentId ? { documentId } : {}),
    };
    return json(await prisma.approvalLog.findMany({ where, orderBy: [{ createdAt: "desc" }, { sequence: "asc" }] }));
  } catch (error) {
    return errorResponse(error, request);
  }
}
