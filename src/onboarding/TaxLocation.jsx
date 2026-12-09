import { useState } from "react";
import { markets } from "../markets/market.js";
import { validTaxLocation, taxLocationFromDraft } from "./taxLocation.js";
export default function TaxLocation({ draft, edit, disabled }) {
  const [address,setAddress]=useState(()=>draft.taxLocation||taxLocationFromDraft(draft));
  const valid=validTaxLocation(address), confirmed=Boolean(draft.taxLocation);
  function change(key,value) {setAddress(previous=>({...previous,[key]:value})); if(confirmed) edit("taxLocation",null);}
  return <fieldset className="ob-billing" disabled={disabled}>
    <legend>Business billing address</legend>
    <p>Confirm the address used for your subscription’s sales tax. This can differ from your business location.</p>
    {[['line1','Street address'],['city','City'],['postal_code','ZIP code']].map(([key,label])=><label key={key} className="ob-field"><span>{label}</span><input value={address[key]} maxLength={key==='postal_code'?10:200} onChange={event=>change(key,event.target.value)} /></label>)}
    <label className="ob-field"><span>State</span><select value={address.state} onChange={event=>change('state',event.target.value)}><option value="">Choose a state</option>{markets.US.address.regions.map(state=><option key={state} value={state}>{state}</option>)}</select></label>
    <p>Country: United States</p>
    <label className="ob-agreement-choice"><input type="checkbox" checked={confirmed} disabled={!valid} onChange={event=>edit('taxLocation',event.target.checked?address:null)} /><span>I confirm this is my business billing and tax address.</span></label>
    {!valid&&<p className="ob-field-hint">Enter a street, city, state and valid ZIP code before confirming.</p>}
    <p className="ob-field-hint">Prices exclude applicable sales tax. Stripe shows the tax and total before you pay. Changing this address requires a new review.</p>
  </fieldset>;
}
