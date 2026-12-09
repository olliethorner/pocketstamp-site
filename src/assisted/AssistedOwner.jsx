import {useEffect,useRef,useState} from 'react';
import {createOnboardingAuth} from '../onboarding/onboardingAuth.js';
import OnboardingAuthScreen from '../onboarding/OnboardingAuthScreen.jsx';
import OnboardingLayout from '../onboarding/OnboardingLayout.jsx';
import {createAssistedApi,messageFor,assistedEnabled} from './api.js';
import {captureInvitation,clearInvitation} from './invitation.js';
import {createOwnerSessionScope} from './ownerSessionScope.js';
import '../onboarding/onboarding.css';
import './assisted.css';
const assistedAuth=createOnboardingAuth({url:import.meta.env.VITE_SUPABASE_URL,key:import.meta.env.VITE_SUPABASE_ANON_KEY,callbackPath:'/assisted'});
export default function AssistedOwner(){
 const [invitation]=useState(()=>{try{return captureInvitation({location:window.location,history:window.history,storage:window.sessionStorage});}catch{window.history.replaceState(null,'',window.location.pathname+window.location.search);return null;}});
 const auth=assistedAuth;
 const [session,setSession]=useState(null),[loading,setLoading]=useState(true),[prep,setPrep]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [sessionGeneration,setSessionGeneration]=useState(0);
 const scope=useRef(null);
 if(!scope.current)scope.current=createOwnerSessionScope();
 const ownerScope=scope.current;
 function apiFor(operation){
  return createAssistedApi({token:async()=>{
   if(!ownerScope.current(operation))throw {code:'unauthorized'};
   const token=await auth.token(false,operation.owner);
   if(!ownerScope.current(operation))throw {code:'unauthorized'};
   return token;
  }});
 }
 function accept(operation,result){
  if(!ownerScope.current(operation))return;
  setPrep(result.preparation);setError('');clearInvitation(window.sessionStorage);
 }
 useEffect(()=>{
  ownerScope.mount();
  if(!auth){setLoading(false);return()=>ownerScope.unmount();}
  let active=true,notifications=0;
  const receive=s=>{
   if(!active)return;
   if(ownerScope.bind(s)){
    setPrep(null);setBusy(false);setError('');setSessionGeneration(g=>g+1);
   }
   setSession(s);setLoading(false);
  };
  const initializationCurrent=ownerScope.checkpoint();
  const sub=auth.subscribe(s=>{notifications++;receive(s);});
  // initialize() is cached by the Auth adapter. A later Auth notification wins.
  auth.initialize().then(s=>{if(initializationCurrent()&&notifications===0)receive(s);}).catch(()=>{
   if(initializationCurrent()&&notifications===0)setError('Verification could not be completed. Sign in with your verified email or request a new verification link.');
  }).finally(()=>{if(initializationCurrent())setLoading(false);});
  return()=>{active=false;ownerScope.unmount();sub.unsubscribe();};
 },[auth,ownerScope]);
 useEffect(()=>{
  const operation=ownerScope.begin();
  if(!operation)return;
  apiFor(operation).request('/current').then(r=>accept(operation,r)).catch(e=>{
   if(ownerScope.current(operation)&&e.code!=='not_found')setError(messageFor(e));
  });
 },[sessionGeneration]);
 async function act(path,body){
  const operation=ownerScope.begin();
  if(!operation)return;
  const api=apiFor(operation);
  setBusy(true);setError('');
  try{accept(operation,await api.request(path,{method:'POST',body}));}
  catch(e){
   if(!ownerScope.current(operation))return;
   setError(messageFor(e));
   // A lost response can follow a committed claim. Recover only as this owner.
   try{accept(operation,await api.request('/current'));}
   catch{/* A failed claim is not an ownership grant. */}
  }finally{if(ownerScope.current(operation))setBusy(false);}
 }
 async function signOut(){
  ownerScope.logout(); // Invalidate synchronously, before the Auth network call.
  setSession(null);setPrep(null);setBusy(false);setError('');
  const current=ownerScope.checkpoint();
  try{await auth.signOut();}catch{if(current())setError('Sign out could not be completed. Please try again.');}
 }
 return <OnboardingLayout onSignOut={session?signOut:undefined}><main className="assisted assisted-owner"><p className="ob-eyebrow">Prepared for your café</p><h1>Your PocketStamp is taking shape.</h1>
 {!assistedEnabled?<p>Assisted onboarding is not available yet. Contact PocketStamp.</p>:loading?<p role="status">Checking your account…</p>:<>
 {error&&<p role="alert" className="assisted-error">{error}</p>}
 {!session?.user.email_confirmed_at?<><p>Sign in or create your own account using the email invited by PocketStamp. Verify your email, then return here. PocketStamp never needs your password.</p><OnboardingAuthScreen auth={auth} onComplete={()=>{}} initialMode="signin"/></>:prep?<>
 <h2>{prep.draft.cafeName}</h2><p>{prep.draft.address}</p><p>{prep.draft.rewardText} · {prep.draft.rewardThreshold} stamps</p><p>Café URL: /join/{prep.slug}</p><p>Status: {prep.state.replaceAll('_',' ')}</p>
 {!prep.imported?<><p>Your setup is saved. Finish importing the prepared logo before reviewing the offer.</p><button disabled={busy} onClick={()=>act('/resume',{})}>Resume preparation</button></>:<><p>Review the complete configuration, choose and save your monthly or annual billing preference, and read any applicable tax and versioned agreement on the next page. Accepting the agreement saves your purchase; you authorise recurring card payment directly in Stripe. Your café activates only after verified payment and readiness checks.</p><a className="ob-button" href={prep.purchaseId?`/onboarding/purchases/${prep.purchaseId}/payment`:'/onboarding/assisted-review'}>{prep.purchaseId?'Continue payment or view activation':'Review configuration and commercial offer'}</a></>}
 </>:invitation?<><p>Signed in as {session.user.email}. Continue to claim the preparation sent to this email. You can review the programme and offer before accepting terms or paying.</p><button disabled={busy} onClick={()=>act('/claim',{token:invitation})}>{busy?'Opening your preparation…':'Open my prepared café'}</button></>:<p>Open the private invitation PocketStamp sent you, or return to the original invitation tab after verifying your email.</p>}
 </>}
 </main></OnboardingLayout>;
}
