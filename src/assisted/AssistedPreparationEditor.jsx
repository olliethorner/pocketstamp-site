import OnboardingCafeStep from '../onboarding/OnboardingCafeStep.jsx';
import OnboardingRewardStep from '../onboarding/OnboardingRewardStep.jsx';
import OnboardingBrandingStep from '../onboarding/OnboardingBrandingStep.jsx';
import {ExperienceEditor} from '../onboarding/OnboardingExperienceStep.jsx';
import ExperienceReview from '../onboarding/ExperienceReview.jsx';
import {locationMapUrl} from '../onboarding/cafeLocation.js';
import {industryFor,returnFrequency} from '../onboarding/industryReminders.js';
import {missingLabels} from './adminPreparation.js';

function PreparedLocation({value, onChange, error}) {
  return <div className="ob-field">
    <p className="ob-field-hint">Use coordinates independently confirmed at the business. This editor never requests the administrator’s device location. Nearby Wallet suggestions remain controlled by Apple and Google.</p>
    {value == null ? <button type="button" className="ob-text-button" onClick={() => onChange({latitude:null,longitude:null,accuracyMeters:null,confirmed:false})}>Add confirmed business coordinates</button> : <>
      <div className="assisted-coordinate-fields">{[['latitude','Latitude'],['longitude','Longitude'],['accuracyMeters','Accuracy in metres']].map(([key,label]) => <div className="ob-field" key={key}>
        <label htmlFor={'assisted-location-'+key}>{label}</label><input id={'assisted-location-'+key} type="number" step={key==='accuracyMeters'?'1':'0.000001'} value={value[key] ?? ''}
          onChange={e => onChange({...value,[key]:e.target.value === '' ? null : Number(e.target.value),confirmed:false})} aria-invalid={Boolean(error)} aria-describedby="cafeLocation-error"/>
      </div>)}</div>
      <label className="ob-checkbox"><input type="checkbox" checked={value.confirmed === true} onChange={e => onChange({...value,confirmed:e.target.checked})}/><span>I have confirmed this point is at the business, with accuracy within 100 metres.</span></label>
      {locationMapUrl(value) && <a className="ob-text-button" href={locationMapUrl(value)} target="_blank" rel="noreferrer">Check confirmed point on a map</a>}
      <button type="button" className="ob-text-button" onClick={() => onChange(null)}>Remove saved location</button>
    </>}
    <p id="cafeLocation-error" className={error ? 'ob-field-error' : 'ob-field-hint'}>{error || 'Optional. Leave unset until the location can be accurately confirmed. An address alone does not set a nearby location.'}</p>
  </div>;
}

export default function AssistedPreparationEditor({preparation: p, step, edit, editSlug, errors, logo, logoControl, surface, setSurface, onStep, locked, dirty}) {
  const draftEdit=(key,value)=>edit('draft',key,value);
  if (step === 'cafe') return <>
    <OnboardingCafeStep draft={p.draft} edit={draftEdit} errors={errors} assisted
      locationControl={<PreparedLocation value={p.draft.cafeLocation} onChange={v=>draftEdit('cafeLocation',v)} error={errors.cafeLocation}/>}/>
    <div className="ob-field assisted-slug-field"><label htmlFor="assisted-slug">Business URL slug</label><input id="assisted-slug" value={p.slug || ''} onChange={e=>editSlug(e.target.value)} aria-invalid={Boolean(errors.slug)} aria-describedby="assisted-slug-hint assisted-slug-error"/>
      <p id="assisted-slug-hint" className="ob-field-hint">For example monday-coffee. Use letters, numbers and hyphens, without a website address. Leave blank until ready; saving reserves it privately.</p>
      <p id="assisted-slug-error" className="ob-field-error">{errors.slug}</p>
    </div>
  </>;
  if (step === 'loyalty') return <>
    <OnboardingRewardStep draft={p.draft} edit={draftEdit} errors={errors} logo={logo}/>
    <p className="ob-field-hint">For nine qualifying visits followed by a reward, choose 9 stamps and matching reward wording. The preview uses 9 until a threshold is saved.</p>
    {!p.draft.birthdayRewardsEnabled && <details className="ob-optional"><summary>{p.draft.industryCategory ? "Birthday reward" : "Original birthday offer"}</summary>
      <p className="ob-field-hint">{p.draft.industryCategory ? "Offer your configured reward on birthdays, separate from normal stamps." : "This existing option offers a free coffee on birthdays, separate from normal stamps. It is not a new configurable reward type."}</p>
      <label className="ob-checkbox"><input type="checkbox" checked={false} onChange={e=>draftEdit('birthdayRewardsEnabled',e.target.checked)}/><span>{p.draft.industryCategory ? "Include birthday rewards" : "Include the original free coffee birthday offer"}</span></label>
    </details>}
  </>;
  if (step === 'branding') return <>{logoControl}<OnboardingBrandingStep draft={p.draft} edit={draftEdit} errors={errors} logo={logo}/>
    <details className="ob-optional"><summary>Logo fit</summary><div className="ob-field"><label htmlFor="brandingLogoFit">Fit within the logo area</label><select id="brandingLogoFit" value={p.draft.brandingLogoFit || 'contain'} onChange={e=>draftEdit('brandingLogoFit',e.target.value)}><option value="contain">Show the whole logo</option><option value="cover">Fill the logo area</option></select></div></details>
  </>;
  if (step === 'customer') return <ExperienceEditor draft={p.draft} edit={draftEdit} errors={errors} experience={p.experience} experienceErrors={errors} editExperience={(key,value)=>edit('experience',key,value)} logo={logo} surface={surface} setSurface={setSurface}/>;
  return <>
    <div className="assisted-review-summary">
      <section><h2>Business and location</h2><p>{p.draft.cafeName || 'Business name not yet set'}</p><p>{[p.draft.address,p.draft.addressCity,p.draft.addressRegion,p.draft.addressPostalCode].filter(Boolean).join(', ') || 'Address not yet set'}</p>{p.draft.industryCategory && <p>{industryFor(p.draft.industryCategory)?.label} · {returnFrequency(p.draft.industryCategory,p.draft.expectedReturnDays)}</p>}<p>{p.draft.operatingCountry} · {p.draft.locationTimezone || 'Timezone not yet set'}</p><p>{p.slug ? `getpocketstamp.com/join/${p.slug}` : 'URL not yet reserved'}</p><p>{p.draft.cafeLocation?.confirmed ? 'Confirmed nearby Wallet location included.' : 'No confirmed nearby Wallet location.'}</p><button type="button" className="ob-text-button" onClick={()=>onStep('cafe')}>{locked ? 'View' : 'Edit'} business details</button></section>
      <section><h2>Reward</h2><p>{p.draft.rewardThreshold ? `${p.draft.rewardThreshold} stamps` : 'Stamp threshold not yet set'} · {p.draft.rewardText || 'Reward wording not yet set'}</p><p>{p.draft.birthdayRewardsEnabled ? (p.draft.industryCategory ? 'Programme reward offered on birthdays.' : 'Original free coffee birthday offer included.') : 'Birthday offer not enabled in this preparation.'}</p><button type="button" className="ob-text-button" onClick={()=>onStep('loyalty')}>{locked ? 'View' : 'Edit'} reward</button></section>
      <section><h2>Branding</h2><p>{p.draft.brandingThemeMode?.replaceAll('_',' ')} · {p.draft.brandingAccentColor || 'Automatic signature colour'}</p><p>{p.hasLogo ? 'Private logo saved.' : 'Logo not yet uploaded.'}</p><button type="button" className="ob-text-button" onClick={()=>onStep('branding')}>{locked ? 'View' : 'Edit'} branding</button></section>
      <section><h2>Owner handover</h2><p>{locked ? 'This preparation is read-only.' : dirty ? 'Save your changes before checking invitation readiness.' : p.missing.length ? `Before inviting: add ${p.missing.map(k=>missingLabels[k] || k.replaceAll('_',' ')).join(', ')}.` : 'Saved configuration is ready for an owner invitation.'}</p><p>The owner verifies their email, reviews the configuration, accepts the agreement and authorises recurring card payment independently.</p></section>
    </div>
    <ExperienceReview draft={p.draft} experience={p.experience} logo={logo} caption={dirty ? 'Unsaved preparation · Preview only' : 'Saved private preparation · Preview only'} onEdit={locked ? undefined : view=>{setSurface(view);onStep(view==='wallet'?'branding':'customer');}}/>
    <p className="ob-field-hint">Illustrative previews only. The poster QR is inert. Final assets and Wallet passes are prepared through the existing paid provisioning process.</p>
  </>;
}
