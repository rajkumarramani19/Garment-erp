import { DAY_MS } from "./time";

export const AD_PLATFORMS = ["Meta", "Google"] as const;
export type AdPlatform = (typeof AD_PLATFORMS)[number];

export interface AdCampaign {
  id: string;
  name: string;
  platform: AdPlatform;
  startedAt: number;
}

/** One campaign on one day. Sales and orders are what the ad platform says came from the ad. */
export interface AdDay {
  campaignId: string;
  day: number;
  spend: number;
  sales: number;
  orders: number;
  clicks: number;
}

export type AdTotals = Pick<AdDay, "spend" | "sales" | "orders" | "clicks">;

export function adTotals(days: AdDay[]): AdTotals {
  const t = { spend: 0, sales: 0, orders: 0, clicks: 0 };
  for (const d of days) {
    t.spend += d.spend;
    t.sales += d.sales;
    t.orders += d.orders;
    t.clicks += d.clicks;
  }
  return t;
}

/** Sales for each rupee spent. */
export const adReturn = (t: AdTotals) => (t.spend > 0 ? t.sales / t.spend : 0);
export const costPerOrder = (t: AdTotals) => (t.orders > 0 ? t.spend / t.orders : null);

export type AdVerdict = "Earning" | "Just covering" | "Losing money" | "Too early";

export interface CampaignResult extends AdTotals {
  campaign: AdCampaign;
  verdict: AdVerdict;
  /** What is left of the ad's sales after product cost and the ad itself. */
  profit: number;
}

/** Ad platforms need a few days to learn before results mean much. */
const LEARNING_MS = 3 * DAY_MS;
const COMFORT = 1.5;

/**
 * `margin` is the share of sales left after product cost (0..1), so an ad
 * covers itself once its return passes 1 / margin. Most profitable first.
 */
export function judgeCampaigns(campaigns: AdCampaign[], days: AdDay[], margin: number, now: number): CampaignResult[] {
  return campaigns
    .flatMap((campaign): CampaignResult[] => {
      const t = adTotals(days.filter((d) => d.campaignId === campaign.id));
      if (!t.spend) return [];
      const kept = adReturn(t) * margin;
      const verdict: AdVerdict =
        now - campaign.startedAt < LEARNING_MS ? "Too early" : kept >= COMFORT ? "Earning" : kept >= 1 ? "Just covering" : "Losing money";
      return [{ ...t, campaign, verdict, profit: t.sales * margin - t.spend }];
    })
    .sort((a, b) => b.profit - a.profit);
}
