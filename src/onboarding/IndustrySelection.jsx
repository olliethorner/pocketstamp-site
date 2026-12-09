import { Coffee, Sparkles, Utensils, PawPrint, Check } from 'lucide-react';
import { industries, industryFor, returnIntervals } from './industryReminders.js';
const icons={cafe:Coffee,beauty:Sparkles,food:Utensils,pets:PawPrint};
export default function IndustrySelection({draft,edit,errors}) {
  const selected=industryFor(draft.industryCategory);
  return <div className="ob-industry">
    <fieldset className="ob-industry-fieldset" aria-describedby="industry-hint">
      <legend>What kind of business do you run?</legend>
      <p id="industry-hint" className="ob-field-hint">We’ll time your loyalty reminders to suit your business.</p>
      <div className="ob-industry-grid">{industries.map(profile=>{
        const Icon=icons[profile.id],checked=profile.id===selected?.id;
        return <label key={profile.id} className={`ob-industry-option${checked?' is-selected':''}`}>
          <input type="radio" name="industryCategory" value={profile.id} checked={checked}
            aria-invalid={!!errors.industryCategory} aria-describedby={errors.industryCategory?'industry-error':undefined}
            onChange={()=>{edit('industryCategory',profile.id);edit('expectedReturnDays',profile.configurable?30:null);}}/>
          <Icon size={22} aria-hidden="true"/><span>{profile.label}</span>
          {checked && <Check size={17} className="ob-industry-check" aria-hidden="true"/>}
        </label>;
      })}</div>
      {errors.industryCategory && <p id="industry-error" className="ob-field-error" role="alert">{errors.industryCategory}</p>}
    </fieldset>
    {selected?.configurable && <details key={selected.id} className="ob-optional ob-return-frequency">
      <summary>How often do customers usually return? <span>Optional</span></summary>
      <p>Once a month is a good starting point. Choose a different rhythm if it suits your business.</p>
      <div className="ob-field"><label htmlFor="expectedReturnDays">Usual return frequency</label>
        <select id="expectedReturnDays" value={draft.expectedReturnDays??30} aria-invalid={!!errors.expectedReturnDays}
          onChange={event=>edit('expectedReturnDays',Number(event.target.value))}>
          {returnIntervals.map(option=><option key={option.days} value={option.days}>{option.label}{option.days===30?' (default)':''}</option>)}
        </select>
        {errors.expectedReturnDays && <p className="ob-field-error" role="alert">{errors.expectedReturnDays}</p>}
      </div>
      <p className="ob-field-hint">PocketStamp uses this to time progress and win-back reminders. These choices are fixed once your programme is activated.</p>
    </details>}
  </div>;
}
