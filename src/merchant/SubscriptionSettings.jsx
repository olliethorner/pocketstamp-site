import { useEffect, useState } from "react";
import { fetchMerchantSubscription, cancelMerchantSubscription } from "./api/merchantApi.js";
import { parseFinancialEvidence } from "../onboarding/introductoryOffer.js";
import { InitialPaymentReceipt } from "../onboarding/IntroductoryOffer.jsx";
function receiptEvidence(data) {
 if (data?.cadence !== "annual" || data.currency !== "gbp" || data.amount !== 27500) return null;
 try { return parseFinancialEvidence(data.financialEvidence); } catch { return null; }
}
export default function SubscriptionSettings({accessToken,merchantContext}) {
 const [data,setData]=useState(null),[status,setStatus]=useState("loading"),[message,setMessage]=useState(""),[confirm,setConfirm]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;fetchMerchantSubscription(accessToken).then(r=>{if(active){setData(r.subscription);setStatus("ready");}}).catch(()=>{if(active)setStatus("error");});return()=>{active=false;};},[accessToken,attempt]);
 const retry=()=>{setStatus("loading");setMessage("");setConfirm(false);setAttempt(n=>n+1);};
 const date=seconds=>new Intl.DateTimeFormat(merchantContext.locale||"en-GB",{dateStyle:"long",timeStyle:"short",timeZone:merchantContext.locationTimezone||merchantContext.merchantTimezone||"Europe/London"}).format(new Date(seconds*1000));
 async function cancel(){setStatus("saving");setMessage("");try{const r=await cancelMerchantSubscription(accessToken,{subscriptionId:data.subscriptionId,expectedPeriodEnd:data.currentPeriodEnd,confirm:true});setConfirm(false);if(r.pending){setStatus("pending");setMessage("We couldn’t confirm the result yet. Check the subscription status before trying again.");}else{setData(r.subscription);setStatus("ready");setMessage("Cancellation scheduled. Your paid access continues until the date shown.");}}catch{setStatus("error");setConfirm(false);setMessage("We couldn’t confirm the cancellation. Check the subscription status before trying again.");}}
 return <section className="min-w-0 md-card rounded-2xl bg-white p-6 ring-1 ring-[var(--ps-border)] lg:col-span-2" aria-label="Subscription"><h2 className="text-xl font-semibold">Subscription</h2>
 {status==="loading"?<p role="status" className="mt-4 text-sm text-[var(--ps-muted)]">Loading your subscription…</p>:null}
 {["error","pending"].includes(status)?<div className="mt-4"><p role="alert">{message||"Your subscription information is temporarily unavailable."}</p><button type="button" className="mt-4 rounded-xl border border-[var(--ps-border)] px-4 py-2 font-semibold" onClick={retry}>Check subscription status</button></div>:null}
 {data&&["ready","saving"].includes(status)?<div className="mt-4 space-y-4">{!data.available?<p className="text-sm text-[var(--ps-muted)]">No self-service subscription is linked to this account. For billing help, contact <a className="underline" href="mailto:support@getpocketstamp.com">support@getpocketstamp.com</a>.</p>:<>
 <p className="font-semibold">{new Intl.NumberFormat(merchantContext.locale||"en-GB",{style:"currency",currency:data.currency}).format(data.amount/100)} / {data.cadence==="annual"?"year":"month"}</p>
 <InitialPaymentReceipt evidence={receiptEvidence(data)} />
 <p>{data.cancelAtPeriodEnd?`Cancellation scheduled for ${date(data.serviceEnd)}.`:data.status==="canceled"?"Subscription ended.":`Current billing period ends ${date(data.currentPeriodEnd)}.`}</p>
 {data.paidThrough&&<p className="text-sm text-[var(--ps-muted)]">Paid access through {date(Date.parse(data.paidThrough)/1000)}. Cancellation does not delete your customer or loyalty records.</p>}
 {message&&<p role="status">{message}</p>}
 {data.canCancel&&!confirm&&<button type="button" onClick={()=>setConfirm(true)} className="rounded-xl border border-[var(--ps-border)] px-4 py-2 font-semibold">Cancel subscription</button>}
 {confirm&&<div role="group" aria-label="Confirm cancellation" className="rounded-xl border border-[var(--ps-border)] p-4"><h3 className="font-semibold">Cancel at the end of this billing period?</h3><p className="mt-2">Your subscription will end on {date(data.currentPeriodEnd)} and will not renew. Your service continues through the period already paid for. No automatic prorated refund is issued.</p><div className="mt-4 flex flex-wrap gap-3"><button disabled={status==="saving"} onClick={cancel} className="rounded-xl bg-[var(--ps-blue)] px-4 py-2 font-semibold text-white disabled:opacity-60">{status==="saving"?"Scheduling cancellation…":"Confirm cancellation"}</button><button disabled={status==="saving"} onClick={()=>setConfirm(false)} className="rounded-xl border border-[var(--ps-border)] px-4 py-2 font-semibold">Keep subscription</button></div></div>}
 </>}</div>:null}
 <p className="mt-5 text-sm text-[var(--ps-muted)]"><a className="underline" href={merchantContext.operatingCountry==="US"?"/legal/us/privacy":"/legal/privacy"} target="_blank" rel="noopener noreferrer">Privacy Notice</a></p>
 </section>;
}
