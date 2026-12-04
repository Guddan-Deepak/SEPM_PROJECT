import fs from "fs";
import puppeteer from "puppeteer";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatDate = (d, utc = false) => {
  if (!d) return "Unknown";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    ...(utc ? { timeZone: "UTC" } : {}),
  });
};

const findSystemBrowser = () => {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);

  return candidates.find((p) => fs.existsSync(p)) || null;
};

const launchBrowser = async () => {
  const baseOpts = {
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  };

  try {
    return await puppeteer.launch(baseOpts);
  } catch (err) {
    const fallbackPath = findSystemBrowser();
    if (!fallbackPath) throw err;
    return await puppeteer.launch({ ...baseOpts, executablePath: fallbackPath });
  }
};

const buildStoriesHtml = ({ group, stories, filterSummary }) => {
  const storyCards =
    stories.length === 0
      ? `<div class="empty">No stories matched the current selection.</div>`
      : stories
          .map((story, idx) => {
            const authorName = escapeHtml(story.createdBy?.fullname || "Unknown User");
            const authorHandle = story.createdBy?.username ? `@${escapeHtml(story.createdBy.username)}` : "";
            const title = story.title ? escapeHtml(story.title) : `Memory #${idx + 1}`;
            const memoryDate = formatDate(story.memoryDate || story.createdAt, true);
            const postedDate = formatDate(story.createdAt, false);
            const typeLabel = escapeHtml((story.contentType || "text").toUpperCase());
            const textHtml = story.text
              ? `<p class="story-text">${escapeHtml(story.text).replace(/\r?\n/g, "<br/>")}</p>`
              : "";

            let mediaHtml = "";
            if (story.contentType === "image" && story.url) {
              mediaHtml = `
                <div class="media-box">
                  <img src="${escapeHtml(story.url)}" alt="${title}" onerror="this.style.display='none'" />
                </div>`;
            } else if ((story.contentType === "video" || story.contentType === "audio") && story.url) {
              mediaHtml = `
                <div class="media-link">
                  <strong>${story.contentType === "video" ? "Video" : "Audio"} Attachment:</strong>
                  <a href="${escapeHtml(story.url)}">${escapeHtml(story.url)}</a>
                </div>`;
            }

            return `
              <article class="story-card">
                <div class="story-header">
                  <div>
                    <div class="story-title">${title}</div>
                    <div class="story-author">${authorName} <span class="handle">${authorHandle}</span></div>
                  </div>
                  <span class="badge badge-${escapeHtml(story.contentType || "text")}">${typeLabel}</span>
                </div>
                ${textHtml}
                ${mediaHtml}
                <div class="story-footer">
                  <span class="memory-pill">Memory Date: ${escapeHtml(memoryDate)}</span>
                  <span>Posted: ${escapeHtml(postedDate)}</span>
                </div>
              </article>`;
          })
          .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(group.name)} — FrameIT Memory Book</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      background: #ffffff;
      line-height: 1.55;
      font-size: 12px;
    }
    .hero {
      background: linear-gradient(135deg, #4c1d95 0%, #7c3aed 60%, #db2777 100%);
      color: #ffffff;
      padding: 24px 28px;
      border-radius: 14px;
      margin-bottom: 20px;
    }
    .brand {
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.85;
      font-weight: 700;
      margin-bottom: 6px;
    }
    .hero h1 {
      margin: 0 0 6px 0;
      font-size: 24px;
      font-weight: 800;
    }
    .hero p {
      margin: 0 0 14px 0;
      font-size: 13px;
      opacity: 0.92;
    }
    .meta-row {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 11px;
      opacity: 0.92;
    }
    .meta-pill {
      background: rgba(255, 255, 255, 0.18);
      padding: 4px 10px;
      border-radius: 999px;
    }
    .story-card {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 16px 18px;
      margin-bottom: 14px;
      background: #f8fafc;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .story-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 10px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 8px;
    }
    .story-title {
      font-size: 15px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 2px;
    }
    .story-author {
      font-size: 11.5px;
      font-weight: 600;
      color: #475569;
    }
    .handle {
      color: #7c3aed;
      font-weight: 500;
    }
    .badge {
      font-size: 10px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 999px;
      background: #ede9fe;
      color: #6d28d9;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      white-space: nowrap;
    }
    .story-text {
      margin: 8px 0 10px 0;
      font-size: 12.5px;
      color: #334155;
    }
    .media-box {
      margin: 10px 0;
      text-align: center;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px;
    }
    .media-box img {
      max-width: 100%;
      max-height: 290px;
      object-fit: contain;
      border-radius: 6px;
    }
    .media-link {
      margin: 8px 0;
      padding: 8px 10px;
      background: #ffffff;
      border: 1px dashed #cbd5e1;
      border-radius: 8px;
      font-size: 11px;
      word-break: break-all;
    }
    .media-link a {
      color: #6d28d9;
      text-decoration: none;
    }
    .story-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 10px;
      font-size: 10.5px;
      color: #64748b;
    }
    .memory-pill {
      background: #ede9fe;
      color: #5b21b6;
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 600;
    }
    .empty {
      padding: 36px;
      text-align: center;
      border: 1px dashed #cbd5e1;
      border-radius: 12px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <header class="hero">
    <div class="brand">FrameIT • Private Circle Memory Book</div>
    <h1>${escapeHtml(group.name)}</h1>
    ${group.description ? `<p>${escapeHtml(group.description)}</p>` : ""}
    <div class="meta-row">
      <span class="meta-pill">Stories: ${stories.length}</span>
      <span class="meta-pill">Exported: ${escapeHtml(formatDate(new Date(), false))}</span>
      ${filterSummary ? `<span class="meta-pill">Filter: ${escapeHtml(filterSummary)}</span>` : ""}
    </div>
  </header>
  <main>
    ${storyCards}
  </main>
</body>
</html>`;
};

/**
 * Generates an A4 PDF buffer for a circle's stories using Puppeteer.
 */
export const generateStoriesPdf = async ({ group, stories, filterSummary = "" }) => {
  const html = buildStoriesHtml({ group, stories, filterSummary });
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    try {
      await page.setContent(html, { waitUntil: "networkidle0", timeout: 15000 });
    } catch {
      await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 10000 });
    }

    const pdfUint8 = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "16mm", right: "14mm", bottom: "16mm", left: "14mm" },
      displayHeaderFooter: true,
      headerTemplate: `<div></div>`,
      footerTemplate: `
        <div style="width:100%; font-size:9px; color:#94a3b8; padding:0 14mm; display:flex; justify-content:space-between;">
          <span>FrameIT — ${escapeHtml(group.name)}</span>
          <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>`,
    });

    return Buffer.from(pdfUint8);
  } finally {
    await browser.close();
  }
};
