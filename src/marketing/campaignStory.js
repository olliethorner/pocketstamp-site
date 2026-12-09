import { getCampaignStatusPresentation, getCampaignDeliveredText } from "../merchantCampaigns.js";

export const CAMPAIGN_EXAMPLE = "Fresh cinnamon buns this Saturday ☕ Come by before they’re gone.";
export const CAMPAIGN_LOOP_MS = 16000;
export function campaignFrame(elapsed, reducedMotion = false) {
  const time = reducedMotion ? 13000 : elapsed % CAMPAIGN_LOOP_MS;
  const letters = Array.from(CAMPAIGN_EXAMPLE);
  const typed = letters.slice(0, Math.floor(letters.length * Math.min(1, Math.max(0, (time - 900) / 5300)))).join("");
  const history = time >= 8400;
  const complete = time >= 11500;
  const status = complete ? "completed" : time >= 10000 ? "processing" : "scheduled";
  const campaign = { status, deliveredCount: complete ? 128 : 0, failedCount: 0 };
  return {
    message: history && !reducedMotion ? "" : typed,
    focused: time >= 900 && time < 6200,
    timeSelected: (time >= 6600 && !history) || reducedMotion,
    scheduleFocused: time >= 6200 && time < 7800,
    scheduling: time >= 7800 && !history,
    history, complete,
    status: getCampaignStatusPresentation(campaign).label,
    delivered: getCampaignDeliveredText(campaign, campaign.deliveredCount),
    fading: time >= 15500,
  };
}
