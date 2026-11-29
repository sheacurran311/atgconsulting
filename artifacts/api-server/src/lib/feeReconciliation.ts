import {type FinancialEntryInput} from "./financialBenefitLedger";
import {cents,savedQuote} from "./customQuote";
import type {Prisma} from "@prisma/client";

type Receipt={id:string;sessionId:string|null;invoiceId:string|null;amountCents:number;refundedCents:number;paidAt:Date|null;liveMode:boolean};
export function reconcileFees(contracted:number|null,entries:FinancialEntryInput[],receipts:Receipt[]){
  const live=receipts.filter(row=>row.liveMode);
  const paid=live.filter(row=>row.paidAt);
  const invoices=live.filter(row=>row.invoiceId);
  const manual=entries.filter(row=>row.category==="engagement-payment");
  const matches=(entry:FinancialEntryInput)=>paid.find(row=>row.id===entry.paymentLink ||
    (entry.sourceSystem.trim().toLowerCase()==="stripe" && [row.id,row.invoiceId,row.sessionId].includes(entry.sourceRecord)));
  const unmatched=manual.filter(entry=>!matches(entry));
  const duplicates=manual.filter(entry=>matches(entry));
  const stripeGross=paid.reduce((sum,row)=>sum+row.amountCents,0);
  const refunds=paid.reduce((sum,row)=>sum+row.refundedCents,0);
  const manualNet=unmatched.reduce((sum,row)=>sum+row.grossCents,0);
  const cash=paid.length || unmatched.length ? stripeGross-refunds+manualNet : null;
  return {contractedCents:contracted,documentedInvoiceCents:invoices.length ? invoices.reduce((sum,row)=>sum+row.amountCents,0) : null,
    documentedInvoiceBalanceCents:invoices.length ? invoices.reduce((sum,row)=>sum+(row.paidAt ? 0 : row.amountCents),0) : null,
    stripeGrossCents:paid.length ? stripeGross : null,refundedCents:paid.length ? refunds : null,manualNetCents:unmatched.length ? manualNet : null,
    collectedCents:cash,contractedLessCollectedCents:contracted===null || cash===null ? null : contracted-cash,
    matchedRecords:duplicates.length,unmatchedManualRecords:unmatched.length,providerRecords:paid.length};
}
export async function workspaceFees(db:Pick<Prisma.TransactionClient,"discoveryProposal"|"quoteInstallment">,scope:{clientId:string;workspace:string},entries:FinancialEntryInput[]){
  const proposal=await db.discoveryProposal.findUnique({where:{discoveryIntakeId:scope.workspace}});
  const quote=proposal?.acceptedAt ? savedQuote(proposal.investment) : null;
  const receipts=proposal ? await db.quoteInstallment.findMany({where:{clientId:scope.clientId,proposalId:proposal.id,liveMode:true}}) : [];
  return reconcileFees(quote ? quote.workstreams.reduce((s,row)=>s+cents(row.amount),0) : null,entries,receipts);
}
