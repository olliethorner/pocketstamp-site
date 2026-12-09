import { markets, marketFor } from "../markets/market.js";
import CafeLocationCapture from "./CafeLocationCapture.jsx";
import IndustrySelection from "./IndustrySelection.jsx";
import { textLimits } from "./onboardingContract.js";
export default function OnboardingCafeStep({ draft, edit, errors, assisted = false, locationControl }) {
  const market = marketFor(draft.operatingCountry || "GB");
  function select(name, label, options, empty = null) {
    return <div className="ob-field"><label htmlFor={name}>{label}</label>
      <select id={name} value={draft[name] ?? ""} aria-invalid={!!errors[name]} onChange={event => {
        const value = event.target.value || null;
        edit(name, value);
        if (name === "operatingCountry") {
          edit("locationTimezone", marketFor(value).defaultTimezone);
          if (!assisted) { edit("addressRegion", null); edit("addressPostalCode", null); }
        }
      }}>{empty && <option value="">{empty}</option>}{options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      {errors[name] && <p className="ob-field-error" role="alert">{errors[name]}</p>}
    </div>;
  }
  function field(name, label, placeholder, autoComplete = "off") {
    return (
      <div className="ob-field" key={name}>
        <label htmlFor={name}>{label}</label>
        <input
          id={name}
          name={name}
          value={draft[name] ?? ""}
          onChange={(e) =>
            edit(name, e.target.value === "" ? null : e.target.value)
          }
          placeholder={placeholder}
          autoComplete={assisted ? "off" : autoComplete}
          type={name === "contactPhone" ? "tel" : "text"}
          maxLength={textLimits[name]}
          aria-invalid={!!errors[name]}
          aria-describedby={errors[name] ? `${name}-error` : undefined}
        />
        {errors[name] && (
          <p className="ob-field-error" id={`${name}-error`}>
            {errors[name]}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="ob-cafe-form">
      {select("operatingCountry", "Where is your business?", Object.values(markets).map(m => [m.country, m.name]))}
      {(assisted || market?.timezones.length > 1) && <>{select("locationTimezone", "Business timezone", market.timezones.map(zone => [zone, zone.replaceAll("_", " ")]), "Choose your business’s timezone")}
        <p className="ob-field-hint">Rewards and reminders follow your business’s local time, including daylight saving.</p></>}
      {field(
        "cafeName",
        "What’s your business called?",
        "e.g. Sunday Coffee",
        "organization",
      )}
      <p className="ob-field-hint">
        This is the name customers will see on their card.
      </p>
      <IndustrySelection draft={draft} edit={edit} errors={errors}/>
      {field("contactName", assisted ? "Contact name (optional)" : "Your name (optional)", assisted ? "Contact name" : "Your name", assisted ? "off" : "name")}
      <details
        className="ob-optional"
        open={
          Boolean(
            assisted || errors.contactName || errors.contactPhone || errors.address || errors.addressRegion || errors.addressPostalCode,
          ) || undefined
        }
      >
        <summary>
          Contact details <span>{assisted ? "Address needed before inviting" : "Optional"}</span>
        </summary>
        <p>
          A few useful details about the people and place behind your business.
        </p>
        {field("contactPhone", "Phone", market.country === "US" ? "+1 (555) 123-4567" : "Contact number", "tel")}
        {field(
          "address",
          "Business address",
          market.country === "US" ? "Street address" : "Street, town and postcode",
          "street-address",
        )}
        {assisted && market.country !== "US" && <>
          {field("addressCity", "Town / city", "Town or city", "address-level2")}
          {field("addressRegion", "County / state", "County", "address-level1")}
          {field("addressPostalCode", "Postcode / ZIP", "Postcode", "postal-code")}
        </>}
        {market.country === "US" && <>
          {field("addressCity", market.address.cityLabel, "City", "address-level2")}
          {select("addressRegion", market.address.regionLabel, market.address.regions.map(r => [r, r]), "Choose a state (optional)")}
          {field("addressPostalCode", market.address.postalLabel, "ZIP code", "postal-code")}
        </>}
      </details>
      <details className="ob-optional"><summary>Business location <span>Optional</span></summary>{locationControl ?? <CafeLocationCapture value={draft.cafeLocation} onChange={value => edit("cafeLocation", value)} />}</details>
    </div>
  );
}
