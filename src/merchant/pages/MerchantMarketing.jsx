import { lazy } from "react";
import DemoDisclosure from "../components/DemoDisclosure.jsx";
const ReminderDemo = lazy(() => import("../components/ReminderDemo.jsx"));
import { MessagePreview } from "../components/VisualDemo.jsx";
import { useState } from "react";
import {
  CAMPAIGN_MESSAGE_MAX_LENGTH,
  canManageCampaigns,
  formatCampaignDateTime,
  getCampaignStatusPresentation,
  isFutureLocalDateTime,
  toScheduledAtIso,
} from "../../merchantCampaigns.js";
import {
  cancelMerchantCampaign,
  createMerchantCampaign,
} from "../api/merchantApi.js";
import {
  canCancelCampaign,
} from "../utils/marketingPresentation.js";

import AutomaticReminderSummary, { AutomaticReminderDetails } from "../AutomaticReminderSummary.jsx";

function MarketingContent(props) {
  const {
  accessToken,
  merchantContext,
  campaigns,
  isLoading,
  error,
  onRefresh,
  } = props;
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [formError, setFormError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [cancellingId, setCancellingId] = useState("");
  const canManage = canManageCampaigns(merchantContext);
  const timeZone = merchantContext.locationTimezone || merchantContext.merchantTimezone || "Europe/London";

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedMessage = message.trim();
    if (!trimmedMessage || trimmedMessage.length > CAMPAIGN_MESSAGE_MAX_LENGTH) {
      setFormError(`Enter a message of up to ${CAMPAIGN_MESSAGE_MAX_LENGTH} characters.`);
      return;
    }
    if (!isFutureLocalDateTime(scheduledAt, new Date(), timeZone)) {
      setFormError("Choose a future business-local time outside a daylight-saving clock change.");
      return;
    }
    setFormError("");
    setIsCreating(true);
    try {
      await createMerchantCampaign(accessToken, {
        message: trimmedMessage,
        scheduledAt: toScheduledAtIso(scheduledAt, timeZone),
      });
      setMessage("");
      setScheduledAt("");
      await onRefresh();
    } catch (campaignError) {
      setFormError(campaignError.message || "Unable to schedule this update.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleCancel(campaignId) {
    if (!window.confirm("Cancel this scheduled update?")) return;
    setFormError("");
    setCancellingId(campaignId);
    try {
      await cancelMerchantCampaign(accessToken, campaignId);
      await onRefresh();
    } catch (campaignError) {
      setFormError(campaignError.message || "Unable to cancel this update.");
    } finally {
      setCancellingId("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
      <section aria-labelledby="promotional-messages-title" className="md-card min-w-0 p-5 sm:p-6">
      <h2 id="promotional-messages-title" className="text-2xl font-semibold">Promotional messages</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--ps-muted)]">
        Write an update for Apple Wallet customers and choose when it should go out. Campaign availability depends on your setup.
      </p>

      <div className="mt-5">
        {canManage ? (
          <form className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={handleSubmit}>
            <label className="block text-sm font-semibold sm:col-span-2">
              Message
              <textarea className="ps-input mt-2 min-h-28 w-full resize-y" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={CAMPAIGN_MESSAGE_MAX_LENGTH} required placeholder="Share a short update" />
              <span className="mt-1 block text-right text-xs font-normal text-[var(--ps-muted)]">{message.length} / {CAMPAIGN_MESSAGE_MAX_LENGTH}</span>
            </label>
            <label className="block text-sm font-semibold">
              Schedule time
              <input className="ps-input mt-2 w-full" type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} required />
              <span className="mt-1 block text-xs font-normal text-[var(--ps-muted)]">Uses your business’s timezone ({timeZone}).</span>
            </label>
            <button className="ps-button-primary sm:mt-7 sm:self-start" type="submit" disabled={isCreating}>{isCreating ? "Scheduling..." : "Schedule message"}</button>
          </form>
        ) : (
          <p className="rounded-xl bg-[var(--ps-cream)] p-4 text-sm text-[var(--ps-muted)]">
            Message history is available below. Campaign management is restricted for this account or location.
          </p>
        )}

        {canManage && <div className="ps-visual-campaign-preview mt-5">
          <span className="ps-visual-eyebrow">Preview · example only</span>
          <MessagePreview message={message.trim() || "A little something to bring you back. Visit us this week."} title={merchantContext.merchantName || "Your business"} label="Illustrative Wallet message · appearance varies by device" />
        </div>}

        {formError ? <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{formError}</p> : null}

      </div>
      </section>
      <AutomaticReminderSummary
        summary={props.reminderSummary} isLoading={props.isReminderSummaryLoading} error={props.reminderError}
        birthdayRewardsEnabled={props.birthdayRewardsEnabled} detailsOpen={detailsOpen} onToggleDetails={() => setDetailsOpen(open => !open)}
      />
      </div>
      <AutomaticReminderDetails summary={props.reminderSummary} birthdayRewardsEnabled={props.birthdayRewardsEnabled} open={detailsOpen} />
      <DemoDisclosure title="Preview reminder examples"><ReminderDemo birthdayRewardsEnabled={props.birthdayRewardsEnabled} /></DemoDisclosure>
      <section aria-labelledby="message-history-title" className="md-card p-5 sm:p-6">
          <h2 id="message-history-title" className="text-xl font-semibold">Message history</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--ps-muted)]">Delivery counts describe Wallet/provider acceptance, not views or opens.</p>
          {isLoading && campaigns.length === 0 ? <p className="mt-4 text-sm text-[var(--ps-muted)]">Loading message history...</p> : null}
          {error ? <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">Message history is unavailable right now.</p> : null}
          {!isLoading && campaigns.length === 0 && !error ? <p className="mt-4 text-sm text-[var(--ps-muted)]">No messages scheduled yet.</p> : null}
          {campaigns.length ? (
            <div className="mt-4 divide-y divide-[var(--ps-border)] border-t border-[var(--ps-border)]">
              {campaigns.map((campaign) => {
                const statusPresentation = getCampaignStatusPresentation(campaign);
                return (
                <div key={campaign.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold">{campaign.message}</p>
                    <p className="mt-1 text-sm text-[var(--ps-muted)]">{formatCampaignDateTime(campaign.scheduledAt, { timezone: timeZone, country: merchantContext.operatingCountry })}</p>
                    {campaign.deliveredText ? <p className="mt-1 text-sm text-[var(--ps-muted)]">{campaign.deliveredText}</p> : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="rounded-full bg-[var(--ps-blue-soft)] px-3 py-1 text-xs font-semibold text-[var(--ps-espresso)]">{statusPresentation.label}</span>
                    {canCancelCampaign(campaign, canManage) ? (
                      <button className="ps-button-secondary" type="button" disabled={cancellingId === campaign.id} onClick={() => handleCancel(campaign.id)}>
                        {cancellingId === campaign.id ? "Cancelling..." : "Cancel"}
                      </button>
                    ) : null}
                  </div>
                </div>
                );
              })}
            </div>
          ) : null}
      </section>
    </div>
  );
}

export default function MerchantMarketing(props) {
  return <MarketingContent {...props} />;
}
