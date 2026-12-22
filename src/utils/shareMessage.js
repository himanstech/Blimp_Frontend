import api from "../api/api";

// Builds the text used when sharing a campaign (WhatsApp, X, email, Instagram, native share).
// Format:
//   Please take a look at this campaign: <title>
//   "<first ~160 characters of the story>…"
//   <link>

const DEFAULT_API_BASE = "https://api.blimp.help/api/v1/auth";

const toPlainText = (html = "") => {
  let text = String(html || "").trim();
  // Some descriptions are stored as a JSON-quoted string.
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    try { text = JSON.parse(text); } catch { text = text.slice(1, -1); }
  }
  return String(text)
    .replace(/\\n/g, " ")
    .replace(/\\"/g, '"')
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
};

export const getStoryExcerpt = (campaign, maxLength = 160) => {
  const story = toPlainText(
    campaign?.description || campaign?.campaign_details || campaign?.rasing_funds_decription || ""
  ).replace(/^["'“”\s]+|["'“”\s]+$/g, "");
  if (!story) return "";
  if (story.length <= maxLength) return story;
  const cut = story.slice(0, maxLength);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : maxLength).replace(/[.,;:\s]+$/, "")}…`;
};

export const buildShareMessage = (campaign, url, { includeUrl = true } = {}) => {
  const title = campaign?.campaign_name || "this campaign";
  const excerpt = getStoryExcerpt(campaign);
  return [
    `Please take a look at this campaign: ${title}`,
    excerpt ? `"${excerpt}"` : "",
    includeUrl ? url : "",
  ].filter(Boolean).join("\n");
};

export const copyText = async (text) => {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const input = document.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  document.execCommand("copy");
  input.remove();
};

/**
 * Resolve the backend 1200x630 campaign OG share card image URL.
 */
export const getCampaignOgImageUrl = (campaign, shareUrl = "") => {
  const routeSegment =
    campaign?.slug ||
    campaign?.id ||
    String(shareUrl).match(/\/campaign\/([^/?#]+)/)?.[1] ||
    "";
  if (!routeSegment) return "";
  const apiBase = String(api?.defaults?.baseURL || DEFAULT_API_BASE).replace(/\/+$/, "");
  return `${apiBase}/campaign-og-image/${encodeURIComponent(routeSegment)}.png`;
};

const resolveCardBlob = async ({ campaign, shareUrl, getBlob }) => {
  if (typeof getBlob === "function") {
    try {
      const localBlob = await getBlob();
      if (localBlob) return localBlob;
    } catch {
      // Fall back to the backend OG card if local canvas export hits CORS or layout limits.
    }
  }
  const cardUrl = getCampaignOgImageUrl(campaign, shareUrl);
  if (!cardUrl) throw new Error("Card URL unavailable");
  const response = await fetch(cardUrl);
  if (!response.ok) throw new Error("Card unavailable");
  return response.blob();
};

export const resolveCardFile = async ({ campaign, shareUrl, getBlob }) => {
  const blob = await resolveCardBlob({ campaign, shareUrl, getBlob });
  const fileSlug = String(campaign?.slug || campaign?.id || "card").replace(/[^a-z0-9-]+/gi, "-");
  return new File([blob], `blimp-campaign-${fileSlug}.png`, { type: "image/png" });
};

/**
 * Share the rendered campaign graphic card PNG (plus caption & link) using
 * native file sharing on mobile, with a download + clipboard fallback on desktop.
 */
export const shareCampaignGraphic = async ({
  campaign,
  shareUrl,
  getBlob,
  readyFile,
  notify,
  openInstagram = false,
}) => {
  const title = campaign?.campaign_name || "BLIMP campaign";
  const message = buildShareMessage(campaign, shareUrl);

  // If a pre-rendered File is ready and Web Share supports files, invoke
  // navigator.share BEFORE any async await so iOS Safari keeps user activation.
  if (readyFile && navigator.canShare?.({ files: [readyFile] })) {
    copyText(message).catch(() => {});
    try {
      await navigator.share({ files: [readyFile], title, text: message });
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }

  try { await copyText(message); } catch { /* clipboard may be blocked */ }

  try {
    const file = readyFile || (await resolveCardFile({ campaign, shareUrl, getBlob }));

    if (navigator.canShare?.({ files: [file] })) {
      if (openInstagram) {
        notify("success", "Caption & link copied. Pick Instagram, then paste it or add a link sticker.");
      }
      await navigator.share({ files: [file], title, text: message });
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    if (openInstagram) {
      window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
      notify("success", "Campaign card downloaded and caption copied. Upload it to Instagram.");
    } else {
      notify("success", "Campaign card downloaded and link copied! Attach the card anywhere to share.");
    }
  } catch (error) {
    if (error?.name === "AbortError") return;
    if (openInstagram) {
      window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
      notify("success", "Caption & link copied. Paste it into Instagram to share.");
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text: buildShareMessage(campaign, shareUrl, { includeUrl: false }),
          url: shareUrl,
        });
        return;
      } catch (shareErr) {
        if (shareErr?.name === "AbortError") return;
      }
    }
    notify("success", "Campaign link and message copied! Paste anywhere to share.");
  }
};

// Instagram has no link previews or web share URL. Share the campaign card image
// and copy the caption + link so it can be pasted or added as a Story link sticker.
export const shareToInstagram = async ({ campaign, shareUrl, notify }) =>
  shareCampaignGraphic({ campaign, shareUrl, notify, openInstagram: true });
