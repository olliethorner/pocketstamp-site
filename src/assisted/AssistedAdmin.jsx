import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createAssistedApi, messageFor, assistedEnabled} from './api.js';
import {preparationForm, savedMatches, canArchive, validateLogo, missingLabels} from './adminPreparation.js';
import SetupProgress from '../onboarding/SetupProgress.jsx';
import {LogoUploadView} from '../onboarding/LogoUpload.jsx';
import AssistedPreparationEditor from './AssistedPreparationEditor.jsx';
import {preparationSteps, stepForField} from './preparationPresentation.js';
import {ArrowLeft, ArrowRight} from 'lucide-react';
import '../onboarding/onboarding.css';
import './assisted.css';
import './assisted-editor.css';

// A different administrator always gets a fresh workspace, including pending requests.
export default function AssistedAdmin(props) {
  return <PreparationWorkspace key={props.adminContext?.id || 'anonymous'} {...props}/>;
}
function PreparationWorkspace({accessToken, adminContext, onLogout, onNavigate, Shell}) {
  const permitted = adminContext?.role === 'owner';
  const api = useMemo(() => createAssistedApi({admin: true, token: async () => accessToken}), [accessToken]);
  const alive = useRef(true), activeApi = useRef(api), busyRef = useRef(false), listSequence = useRef(0);
  useLayoutEffect(() => { activeApi.current = api; }, [api]);
  const createStorageKey = `pocketstamp.assisted.create.${adminContext?.id}`;
  const createKey = useRef(null);
  const [items, setItems] = useState([]), [prep, setPrep] = useState(null);
  const [busy, setBusy] = useState(''), [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState(''), [listError, setListError] = useState(''), [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState({}), [conflict, setConflict] = useState(false);
  const [email, setEmail] = useState(''), [invitation, setInvitation] = useState('');
  const [logo, setLogo] = useState(null), [logoError, setLogoError] = useState('');
  const [dirty, setDirty] = useState(false), [step, setStep] = useState('cafe');
  const [showArchived, setShowArchived] = useState(false), [pendingCreation, setPendingCreation] = useState(false);
  const [surface, setSurface] = useState('join');
  useLayoutEffect(() => { document.getElementById('assisted-step-title')?.focus({preventScroll:true}); }, [step]);
  const current = useCallback(() => alive.current && activeApi.current === api, [api]);

  const list = useCallback(async () => {
    const sequence = ++listSequence.current;
    try {
      const result = await api.request();
      if (current() && sequence === listSequence.current) { setItems(result.preparations); setListError(''); }
    } catch (e) {
      if (current() && sequence === listSequence.current) setListError(`The list could not be refreshed. ${messageFor(e)}`);
    } finally { if (current() && sequence === listSequence.current) setLoadingList(false); }
  }, [api, current]);
  useEffect(() => {
    // Reset the external request lifecycle when the authenticated API changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    alive.current = true; busyRef.current = false; setBusy('');
    try { createKey.current = sessionStorage.getItem(createStorageKey); } catch { /* Same-tab recovery still works. */ }
    setPendingCreation(Boolean(createKey.current));
    if (assistedEnabled && permitted) list(); else setLoadingList(false);
    return () => { alive.current = false; };
  }, [createStorageKey, list, permitted]);
  useEffect(() => {
    let active = true, url;
    // Retire the previous private blob before loading the selected revision.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLogo(null); setLogoError('');
    if (prep?.hasLogo) {
      setLogo({status: 'loading'});
      api.request(`/${prep.id}/logo`).then(blob => {
        if (!active) return;
        url = URL.createObjectURL(blob); setLogo({status: 'ready', url});
      }).catch(() => { if (active) { setLogo({status: 'error'}); setLogoError('The saved logo could not be loaded. Refresh this preparation to retry.'); } });
    }
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [api, prep?.id, prep?.hasLogo, prep?.revision]);
  useEffect(() => {
    if (!dirty) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function accept(value) {
    setPrep(value); setEmail(value.ownerEmail || ''); setDirty(false); setInvitation('');
    setFieldErrors({}); setConflict(false);
    setItems(previous => [value, ...previous.filter(item => item.id !== value.id)]);
  }
  function report(e) {
    if (e.code === 'slug_unavailable') { setFieldErrors(previous => ({...previous, slug: 'This business URL is already reserved. Choose another URL, or leave it blank while preparing.'})); revealError('slug'); }
    if (e.code === 'revision_conflict' || e.conflict) {
      setConflict(true); setError('The saved preparation changed. Your edits are still here. Reload the saved version before editing again.');
    } else if (e.code === 'validation_error') {
      setError('The server did not accept these details. Your edits have been kept. Check the highlighted fields; if none are highlighted, refresh the saved version before retrying.');
    } else setError(messageFor(e));
  }
  async function run(label, action, success) {
    if (busyRef.current || !current()) return;
    busyRef.current = true; setBusy(label); setError(''); setNotice('');
    try {
      const result = await action();
      if (!current()) return;
      success(result);
      await list(); // A list failure must not turn a confirmed save into a failed save.
    } catch (e) { if (current()) report(e); }
    finally { if (current()) { busyRef.current = false; setBusy(''); } }
  }
  const leaveEdits = () => !dirty || window.confirm('Discard your unsaved changes and open another preparation?');
  function create() {
    if (!leaveEdits()) return;
    createKey.current ||= crypto.randomUUID();
    try {
      sessionStorage.setItem(createStorageKey, createKey.current);
      if (sessionStorage.getItem(createStorageKey) !== createKey.current) throw new Error('recovery_unavailable');
    } catch {
      setError('This browser cannot keep the recovery reference. Allow session storage or use another browser before creating a preparation. Existing preparations can still be edited.');
      return;
    }
    setPendingCreation(true);
    run('Creating preparation…', () => api.request('', {method: 'POST', body: {requestKey: createKey.current}}), result => {
      setStep('cafe'); setSurface('join'); accept(result.preparation); createKey.current = null; setPendingCreation(false);
      try { sessionStorage.removeItem(createStorageKey); } catch { /* No preparation content is stored here. */ }
      setNotice('Private preparation created. You can save incomplete details and return later.');
    });
  }
  function select(item) {
    if (!leaveEdits()) return;
    run('Loading preparation…', () => api.request('/' + item.id), result => { setStep('cafe'); setSurface('join'); accept(result.preparation); });
  }
  function reload() {
    if (dirty && !window.confirm('Discard your unsaved changes and reload the saved preparation?')) return;
    if (prep) run('Loading preparation…', () => api.request('/' + prep.id), result => accept(result.preparation));
  }
  function edit(section, key, value) {
    if (locked || busyRef.current || conflict) return;
    setPrep(previous => ({...previous, [section]: {...previous[section], [key]: value}}));
    setDirty(true); setInvitation(''); setNotice(''); setError('');
    setFieldErrors(previous => ({...previous, [key]: undefined}));
  }
  function save(event) {
    event.preventDefault();
    if (busyRef.current || locked || !dirty || conflict) return;
    const {errors, payload} = preparationForm(prep);
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setError('These details have not been saved. Correct the highlighted fields.');
      revealError(Object.keys(errors)[0]); return;
    }
    const id = prep.id;
    run('Saving preparation…', async () => {
      try { return await api.request('/' + id, {method: 'PATCH', body: payload}); }
      catch (failure) {
        if (!failure.code || ['unavailable', 'storage_unavailable', 'revision_conflict'].includes(failure.code)) {
          let saved;
          try { saved = (await api.request('/' + id)).preparation; } catch { /* Keep edits and retry the same preparation. */ }
          if (saved && savedMatches(saved, payload)) return {preparation: saved};
          if (saved && saved.revision !== payload.expectedRevision) throw {code: 'revision_conflict'};
        }
        throw failure;
      }
    }, result => { accept(result.preparation); setNotice('Preparation saved. Any earlier invitation is invalid.'); });
  }
  function upload(file) {
    if (!file || locked || dirty || conflict || busyRef.current) return;
    const check = validateLogo(file); setLogoError(check.error || '');
    if (check.error) return;
    const image = file.type === check.mime ? file : new File([file], file.name, {type: check.mime});
    run('Uploading logo…', () => api.request(`/${prep.id}/logo`, {method: 'PUT', file: image, revision: prep.revision}), result => {
      accept(result.preparation); setNotice('Logo saved. Earlier invitations are invalid.');
    });
  }
  function archive() {
    if (!canArchive(prep)) return;
    if (!window.confirm(`Archive ${prep.draft.cafeName || 'this untitled preparation'}?${dirty ? ' Unsaved edits will be discarded.' : ''} Outstanding invitations will stop working and the URL reservation will be released. The record and logo are retained for audit. It cannot be restored.`)) return;
    run('Archiving preparation…', () => api.request(`/${prep.id}/archive`, {method: 'POST', body: {expectedRevision: prep.revision}}), result => {
      setItems(previous => previous.map(item => item.id === result.preparation.id ? result.preparation : item));
      setPrep(null); setDirty(false); setInvitation(''); setFieldErrors({}); setConflict(false);
      setNotice('Preparation archived. Outstanding invitations are revoked and its URL reservation is released.');
    });
  }
  function invite() {
    if (locked || dirty || conflict || busyRef.current || prep.missing.length) return;
    const address = email.normalize('NFC').trim().toLowerCase();
    // Reject control characters using the existing server email contract.
    // eslint-disable-next-line no-control-regex
    if (address.length > 254 || !/^\S+@[^\s@]+\.[^\s@]+$/.test(address) || /[<>\x00-\x1f\x7f]/.test(address)) {
      setFieldErrors(previous => ({...previous, ownerEmail: 'Enter the actual owner’s valid email address.'})); return;
    }
    run('Creating invitation…', () => api.request(`/${prep.id}/invitation`, {method: 'POST', body: {expectedRevision: prep.revision, email: address}}), result => {
      accept(result.preparation); setInvitation(result.invitationUrl);
    });
  }
  function revealError(field) {
    setStep(stepForField(field));
    if (field.startsWith('poster')) setSurface('poster');
    else if (field.startsWith('join')) setSurface('join');
    requestAnimationFrame(() => {
      const input = document.getElementById(field) || document.getElementById('assisted-' + field) || document.querySelector('#assisted-preparation-form [aria-invalid=true]');
      for (let parent = input?.parentElement; parent; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
      input?.focus();
    });
  }
  function changeStep(next, validate = false) {
    if (busyRef.current) return;
    if (validate && !locked) {
      const {errors} = preparationForm(prep);
      const currentErrors = Object.fromEntries(Object.entries(errors).filter(([key]) => stepForField(key) === step));
      setFieldErrors(previous => ({...previous, ...currentErrors}));
      if (Object.keys(currentErrors).length) { revealError(Object.keys(currentErrors)[0]); return; }
    }
    setStep(next);
  }
  function editSlug(value) {
    if (locked || busyRef.current || conflict) return;
    setPrep(previous => ({...previous, slug: value})); setDirty(true); setInvitation(''); setNotice(''); setError('');
    setFieldErrors(previous => ({...previous, slug: undefined}));
  }
  const guardLeave = action => { if (!dirty || window.confirm('Discard your unsaved preparation changes and leave?')) action?.(); };
  const locked = prep && (prep.claimed || prep.purchaseId || prep.state === 'archived');
  const shown = items.filter(item => showArchived ? item.state === 'archived' : item.state !== 'archived');
  return <Shell active="/admin/assisted" adminContext={adminContext} onLogout={() => guardLeave(onLogout)} onNavigate={path => guardLeave(() => onNavigate?.(path))}>
    <div className="assisted-admin ob-app">
      <header className="assisted-introduction"><p className="ob-eyebrow">PocketStamp · Assisted onboarding</p><h1>Prepare a business. Invite its owner.</h1>
        <p>Save a private preparation, add its logo and preview the experience. The owner reviews the offer and pays before the business goes live.</p></header>
      {!assistedEnabled ? <p role="status">Assisted onboarding is not available yet.</p> : !permitted ? <p role="status">An owner administrator account is required for assisted onboarding.</p> : <>
        <div className="assisted-actions"><button disabled={Boolean(busy) || loadingList} onClick={create}>{pendingCreation ? 'Recover new preparation' : 'New preparation'}</button>
          <button disabled={Boolean(busy) || !prep} onClick={reload}>Refresh status</button></div>
        {pendingCreation && <p role="status">If creation was interrupted, Recover new preparation retrieves the same record without creating a duplicate.</p>}
        {error && <p role="alert" className="assisted-error">{error}</p>}
        {notice && <p role="status" className="assisted-notice">{notice}</p>}
        {busy && <p role="status">{busy}</p>}
        {listError && <div className="assisted-error"><p role="alert">{listError}</p><button disabled={Boolean(busy)} onClick={list}>Refresh list</button></div>}
        <div className="assisted-workspace">
          <aside className="assisted-list" aria-label="Saved preparations"><h2>{showArchived ? 'Archived preparations' : 'Saved preparations'}</h2>
            <label className="assisted-check"><input type="checkbox" checked={showArchived} onChange={event => setShowArchived(event.target.checked)}/>Show archived</label>
            {loadingList ? <p>Loading preparations…</p> : !shown.length && <p>{showArchived ? 'No archived preparations in this list.' : 'No active preparations in this list.'}</p>}
            {shown.map(item => <button key={item.id} disabled={Boolean(busy)} aria-current={prep?.id === item.id ? 'true' : undefined} onClick={() => select(item)}>
              <strong>{item.draft.cafeName || 'Untitled business'}</strong><span>{item.state.replaceAll('_', ' ')}</span>
              {prep?.id === item.id && dirty && <span>Unsaved changes</span>}
            </button>)}
            {showArchived && <p>Archived records are retained for audit and cannot be restored.</p>}
          </aside>
          {prep ? <section className="assisted-editor" aria-label="Preparation editor">
            <div className="assisted-status"><h2>{prep.draft.cafeName || 'New business preparation'}</h2><p>Status: {prep.state.replaceAll('_', ' ')}</p><p role="status">{dirty ? 'Unsaved changes' : 'Saved version'}</p>
              {prep.purchaseId && <button disabled={Boolean(busy)} onClick={() => run('Rechecking payment…', () => api.request(`/${prep.id}/retry-billing`, {method: 'POST', body: {}}), result => { accept(result.preparation); setNotice('Payment evidence check queued. Provisioning and activation keep their existing retry rules.'); })}>Recheck payment evidence</button>}
              {prep.reason && <p>Attention: {prep.reason.replaceAll('_', ' ')}</p>}
              {prep.merchantId && <a href={`/admin/cafes/${encodeURIComponent(prep.merchantId)}`}>Open merchant record</a>}
            </div>
            {locked ? <p>{prep.state === 'archived' ? 'This preparation is archived and read-only.' : 'The owner now manages this setup. Claimed or purchased preparations cannot be changed or archived here.'}</p> : <p>Private preparations can be incomplete. Business name, street address, reward, URL, country/timezone and logo are needed before an invitation. The owner confirms the commercial offer and payment separately.</p>}
            <div className="assisted-actions assisted-save-actions">
              <button type="submit" form="assisted-preparation-form" disabled={Boolean(busy) || locked || !dirty || conflict}>Save preparation</button>
              {dirty && <button type="button" disabled={Boolean(busy)} onClick={reload}>Discard unsaved changes</button>}
              {canArchive(prep) && <button type="button" disabled={Boolean(busy)} onClick={archive}>Archive preparation</button>}
            </div>
            <SetupProgress contentItems={preparationSteps} step={step} onStep={changeStep} disabled={Boolean(busy)} fiveSteps/>
            <div className="ob-title-block"><span className="ob-eyebrow">{preparationSteps.find(item=>item.id===step).eyebrow}</span><h1 id="assisted-step-title" tabIndex={-1}>{preparationSteps.find(item=>item.id===step).title}</h1><p>{preparationSteps.find(item=>item.id===step).description}</p></div>
            <form id="assisted-preparation-form" noValidate onSubmit={save}>
              <fieldset className="assisted-step-fields" disabled={Boolean(busy) || (step !== 'review' && (locked || conflict))}>
                <legend className="ob-visually-hidden">{preparationSteps.find(item=>item.id===step).label}</legend>
                <AssistedPreparationEditor key={prep.id} preparation={prep} step={step} edit={edit} editSlug={editSlug} errors={fieldErrors} logo={logo || {status:'empty'}} surface={surface} setSurface={setSurface} onStep={changeStep} locked={locked} dirty={dirty}
                  logoControl={<LogoUploadView draft={prep.draft} logo={logo || {status:'empty'}} hasLogo={prep.hasLogo} upload={{phase:busy === 'Uploading logo…'?'uploading':'idle'}} onUpload={upload} disabled={Boolean(busy) || locked || dirty || conflict} errorMessage={logoError}
                    onReload={reload} hint={dirty ? 'Save or discard your changes before uploading a logo.' : 'PNG, JPEG or WebP, up to 4 MB. Private upload; replacement is supported.'}/>} />
              </fieldset>
            </form>
            <footer className="ob-step-footer"><div>{step !== 'cafe' && <button type="button" className="ob-back" disabled={Boolean(busy)} onClick={()=>changeStep(preparationSteps[preparationSteps.findIndex(item=>item.id===step)-1].id)}><ArrowLeft size={18} aria-hidden="true"/>Back</button>}</div>
              {step !== 'review' && <button type="button" className="ob-button" disabled={Boolean(busy)} onClick={()=>changeStep(preparationSteps[preparationSteps.findIndex(item=>item.id===step)+1].id,true)}>Continue<ArrowRight size={18} aria-hidden="true"/></button>}
            </footer>
            {step === 'review' && !locked && <section className="assisted-invite"><h3>Invite the owner</h3>
              {prep.missing.length > 0 && <p>Before inviting: add {prep.missing.map(key => missingLabels[key] || key.replaceAll('_', ' ')).join(', ')}.</p>}
              <p>The owner verifies this email and accepts the current monthly offer and agreement in PocketStamp. Creating a link does not send an email.</p>
              <label htmlFor="assisted-ownerEmail">Actual owner email</label><input id="assisted-ownerEmail" type="email" value={email} aria-invalid={Boolean(fieldErrors.ownerEmail)} aria-describedby={fieldErrors.ownerEmail ? 'assisted-ownerEmail-error' : undefined} onChange={event => { setEmail(event.target.value); setInvitation(''); setFieldErrors(previous => ({...previous, ownerEmail: undefined})); }}/>
              {fieldErrors.ownerEmail && <p id="assisted-ownerEmail-error" className="assisted-field-error">{fieldErrors.ownerEmail}</p>}
              <button disabled={Boolean(busy) || dirty || conflict || prep.missing.length > 0 || !email} onClick={invite}>{prep.expiresAt ? 'Replace invitation' : 'Create private invitation'}</button>
              {invitation && <div><p>Valid for seven days. Share privately with the owner. Replacing the link invalidates the previous one.</p><label>Private invitation<input readOnly value={invitation}/></label>
                <button onClick={() => navigator.clipboard.writeText(invitation).then(() => { if (current()) setNotice('Invitation copied.'); }).catch(() => { if (current()) setError('Copy the invitation from the field above.'); })}>Copy invitation</button></div>}
            </section>}
          </section> : <p>Choose a saved preparation or start a new one.</p>}
        </div>
      </>}
    </div>
  </Shell>;
}
