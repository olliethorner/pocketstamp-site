import { useRef, useState } from "react";
import { ArrowRight, Download, Wallet } from "lucide-react";
import MerchantGetCustomers from "./MerchantGetCustomers.jsx";
import CustomerSetup from "../CustomerSetup.jsx";
import { fetchLaunchKitAsset } from "../api/merchantApi.js";
export default function MerchantLaunchKit({accessToken,activation}){
 const {status,data,retry}=activation,[copy,setCopy]=useState("idle"),[error,setError]=useState(""),[busy,setBusy]=useState(false),lock=useRef(false);
 const joinUrl=status==="ready"?data?.joinUrl||"":"";
 async function download(id){if(lock.current)return;lock.current=true;setBusy(true);setError("");try{const result=await fetchLaunchKitAsset(accessToken,id);const url=new URL(result.url);if(url.protocol!=="https:"&&!(import.meta.env.DEV&&url.protocol==="http:"))throw Error();window.location.assign(url.href);}catch{setError("We couldn’t download that poster. Please try again.");}finally{lock.current=false;setBusy(false);}}
 const preview=status==="ready"?data?.walletPreview:null;
 return <><div className="md-launch-intro"><p>Your customer materials, already prepared. Put your QR where people order and pay.</p><button className="md-text-button" onClick={retry}>Check setup again</button></div>
 <MerchantGetCustomers joinUrl={joinUrl} setupStatus={status} copyState={copy} onCopyJoinUrl={async()=>{if(!joinUrl)return;try{await navigator.clipboard.writeText(joinUrl);setCopy("copied");}catch{setCopy("failed");}}}>
 {status==="ready"&&<div className="md-launch-materials"><section className="md-card md-setup-card"><span className="md-feature-icon"><Download size={22}/></span><h3>Put your QR on the counter.</h3><p>Print your existing customer poster. Customers scan, join and save their card to Wallet.</p><div className="md-setup-actions">{(data?.assets||[]).filter(a=>a.state==="ready").map(a=><button disabled={busy} className="md-button" key={a.id} onClick={()=>download(a.id)}><Download size={16}/>Download poster {a.type.endsWith("pdf")?"PDF":"PNG"}</button>)}</div>{!data?.assets?.some(a=>a.state==="ready")&&<p>Your customer QR is available above. Contact PocketStamp if you need help with print materials.</p>}{error&&<p role="alert" className="md-error-notice">{error}</p>}</section>
 {preview&&<section className="md-card md-setup-card"><span className="md-feature-icon"><Wallet size={22}/></span><h3>Your loyalty card</h3><div className="md-launch-wallet" style={{background:preview.backgroundColor||undefined,color:preview.foregroundColor||undefined}}>{preview.logoUrl&&<img src={preview.logoUrl} alt=""/>}<strong>{preview.cafeName}</strong><div className="md-launch-stamps" aria-label={`${preview.threshold} stamps to a reward`}>{Array.from({length:Math.min(20,Number(preview.threshold)||0)},(_,i)=><span key={i}/>)}</div><p>{preview.reward}</p></div><p className="md-launch-caption">Brand preview. Wallet appearance varies by device.</p></section>}</div>}
 </MerchantGetCustomers>
 <section className="md-card md-launch-next"><div><span className="md-eyebrow">Next · Set up once</span><h2>Set up your counter</h2><p>Use a device you already have with PocketStamp Scanner. Software Scanner is included; staff won’t need your owner login.</p></div><a className="md-button md-button-primary" href="/merchant/counter">Set up your counter<ArrowRight size={17}/></a></section>
 {status==="ready"&&!data?.legacy&&<CustomerSetup accessToken={accessToken} supportOnly/>}
 <div className="md-launch-owner"><a href="/merchant">Dashboard</a><a href="/merchant/marketing">Campaigns</a><a href="/merchant/loyalty-settings">Loyalty settings</a><a href="mailto:support@getpocketstamp.com">Need help? Contact PocketStamp</a></div></>;
}
