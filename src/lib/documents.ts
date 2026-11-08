import { ApprovalDocumentType, ApprovalStage, DocumentKind, Prisma, Role } from "@prisma/client";

const prefixes: Record<DocumentKind, string> = {
  PURCHASE: "PO",
  SALES_ORDER: "SO",
  RECEIPT: "RC",
  SHIPMENT: "SH",
};

export async function nextDocumentNumber(
  tx: Prisma.TransactionClient,
  tenantId: string,
  kind: DocumentKind,
  businessDate: Date,
): Promise<string> {
  const year = businessDate.getUTCFullYear();
  const sequence = await tx.documentSequence.upsert({
    where: { tenantId_kind_year: { tenantId, kind, year } },
    update: { nextValue: { increment: 1 } },
    create: { tenantId, kind, year, nextValue: 2 },
    select: { nextValue: true },
  });
  const value = sequence.nextValue - 1;
  return `${prefixes[kind]}-${year}-${String(value).padStart(6, "0")}`;
}

export async function createAutoApprovals(
  tx: Prisma.TransactionClient,
  tenantId: string,
  documentType: ApprovalDocumentType,
  documentId: string,
  documentNo: string,
): Promise<void> {
  await tx.approvalLog.createMany({
    data: [
      { tenantId, documentType, documentId, documentNo, stage: ApprovalStage.SUPERVISOR, sequence: 1, actorRole: Role.MANAGER },
      { tenantId, documentType, documentId, documentNo, stage: ApprovalStage.FINANCE, sequence: 2, actorRole: Role.FINANCE },
      { tenantId, documentType, documentId, documentNo, stage: ApprovalStage.GENERAL_MANAGER, sequence: 3, actorRole: Role.TENANT_ADMIN },
    ],
  });
}
