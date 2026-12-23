import type { Locator, Page } from "playwright-core";
import { getFlowPage, inEnglish } from "./chrome.js";
import type { FlowAsset } from "./flow-assets.js";
import { newestNanoBanana } from "./flow-composer.js";
import { hoverTile } from "./flow-download.js";
import type { Job } from "./queue.js";

export interface FlowState {
  url: string;
  signedIn: boolean;
  inProject: boolean;
  plan?: string;
  credits_remaining?: number;
  composer?: string;
  hint?: string;
}

export const IMAGE_TIMEOUT_MS = 3 * 60_000;
export const VIDEO_TIMEOUT_MS = 12 * 60_000;
export const FAILURE_TEXT = /failed|couldn.t|unable/i;

export const pause = (page: Page, ms: number) => page.waitForTimeout(ms);

// `detailed` opens the account panel to read the balance, so it must not run while a generation is driving the page.
export async function getFlowState(detailed = false): Promise<FlowState> {
  const page = await getFlowPage();
  const url = page.url();
  // Signed-out visitors are bounced to the marketing page or Google's sign-in.
  const signedIn = !/\/about|accounts\.google\.com/.test(url);
  const inProject = /\/project\//.test(url);
  const state: FlowState = { url, signedIn, inProject };
  if (!signedIn) state.hint = "Not signed in. Run `npm run login` and sign in to Google in the Flow Chrome window.";
  else if (!inProject) state.hint = "Signed in, but no project is open. Open or create a project in the Flow Chrome window.";
  else if (detailed) {
    state.plan = await page.getByRole("button", { name: "Account details" }).innerText().then((t) => t.trim().split("\n")[0], () => undefined);
    state.credits_remaining = await readCredits(page).catch(() => undefined);
    state.composer = await settingsTrigger(page).innerText().then((t) => t.replace(/\s+/g, " ").trim(), () => undefined);
  }
  return state;
}

// Menus close on Escape; the account panel does not and needs its own close button.
export async function dismissOverlays(page: Page): Promise<void> {
  await leaveSideMenu(page);
  await closeWhatsNew(page);
  await page.keyboard.press("Escape");
  const closePanel = page.getByRole("button", { name: "Close account panel" });
  if (await closePanel.isVisible().catch(() => false)) await closePanel.click({ timeout: 5000 }).catch(() => {});
  await clearBackdrops(page);
}

// Flow's "What's new" popup (mapped 2026-12-06 after every image job of another app failed on 'Settings trigger').
// After an update Flow opens dialog "What's new" (`flow-change-log-modal`) over the project once: an iframe of slides
// whose `Next` controls are labels with role=button, and below it `View all changelogs` (closes it and leaves the
// project for /changelogs) and `Get started`. Escape and the blurred backdrop do nothing and `Get started` stays
// disabled until the last slide has been shown, so the page behind it cannot be used and every step waits out its
// timeout. This pages through the slides and presses Get started; if that never enables, View all changelogs closes
// it and the project is loaded again.
export async function closeWhatsNew(page: Page): Promise<boolean> {
  const modal = page.locator("flow-change-log-modal");
  if (!(await modal.count().catch(() => 0))) return false;
  if (process.env.FLOW_MCP_DEBUG) console.error("[flow-mcp] closing Flow's What's new popup");
  const start = modal.getByRole("button", { name: "Get started" });
  const slides = modal.frameLocator("iframe");
  for (let i = 0; i < 15 && !(await start.isEnabled().catch(() => false)); i++) {
    const next = slides.getByRole("button", { name: "Next" }).locator("visible=true").first();
    if (!(await next.count().catch(() => 0))) {
      await pause(page, 700);
      continue;
    }
    await next.click({ timeout: 3000 }).catch(() => {});
    await pause(page, 600);
  }
  if (await start.isEnabled().catch(() => false)) {
    await start.click({ timeout: 5000 }).catch(() => {});
  } else {
    const back = page.url();
    const all = modal.getByRole("button", { name: "View all changelogs" });
    if (await all.count()) {
      await all.click({ timeout: 5000 }).catch(() => {});
      await page.waitForURL(/\/changelogs/, { timeout: 10_000 }).catch(() => {});
      await page.goto(inEnglish(back), { waitUntil: "domcontentloaded" });
      await pause(page, 2500);
    }
  }
  await modal.waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
  if (await modal.count().catch(() => 0)) {
    throw new Error("Flow is showing its \"What's new\" popup and it would not close. Close it in the Flow window (page through it and press Get started), then try again.");
  }
  return true;
}

// Some of Flow's menus ignore Escape (the agent's model menu did, 2026-10-13), and the invisible backdrop behind an
// open menu ("cdk-overlay-backdrop settings-menu-backdrop") then swallows every click on the page: that is how an agent
// batch failed with "Could not switch Agent mode on". Clicking the backdrop is how such a menu closes, picking nothing.
export async function clearBackdrops(page: Page): Promise<void> {
  const showing = page.locator(".cdk-overlay-backdrop.cdk-overlay-backdrop-showing");
  for (let i = 0; i < 4 && (await showing.count().catch(() => 0)); i++) {
    await showing.last().click({ force: true, timeout: 4000 }).catch(() => {});
    await pause(page, 500);
  }
}

// The agent's switch was renamed "Agent" -> "Flow Agent" (seen 2026-11-21); either name, and nothing else, is it.
export const agentToggle = (page: Page) => page.getByRole("button", { name: /^(Flow )?Agent$/ });

// The agent's own image model, set to the newest Nano Banana like single images. Best effort: a batch never fails over it.
// Since 2026-11-21 it is a radio group "Model" inside the "Image defaults" sub-panel (radios "🍌 Nano Banana 2.1" ...).
export async function pickAgentImageModel(page: Page): Promise<void> {
  const group = page.locator("flow-agent-panel").getByRole("radiogroup", { name: "Model" });
  const radios = group.getByRole("radio");
  if (!(await radios.first().isVisible().catch(() => false))) return;
  // The radios are bare <input>s named by their <label>: no aria-label, no text of their own, so reading attributes gave
  // empty names and the agent silently stayed on its old model (found 2026-12-08 when Nano Banana 3 arrived). The
  // accessibility snapshot carries the computed names, in the same order as the radios.
  const names = [...(await group.ariaSnapshot()).matchAll(/- radio "((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\s+/g, " ").trim());
  const index = names.length === (await radios.count()) ? newestNanoBanana(names) : -1;
  if (index < 0 || (await radios.nth(index).isChecked().catch(() => true))) return;
  // A click on the <input> itself times out (its label takes the pointer); the label's own text is what a person clicks.
  await group.getByText(names[index], { exact: true }).first().click({ timeout: 4000 }).catch(() => radios.nth(index).click({ timeout: 2000, force: true }).catch(() => {}));
  await pause(page, 400);
}

// The agent settings panel replaces the composer, hiding the Agent button. Back leaves it; since 2026-11-21 the defaults
// sit one level deeper ("Image defaults"), so it can take two Backs. Changes there save as they are made.
// Since 2026-11-24 an agent conversation stays open as a panel docked on the right (`flow-agent-panel`, header with
// "Open session history", "Agent settings", "Close"). While it shows, the page's own prompt box, Settings trigger and
// Flow Agent switch are gone, so every job that needs the plain composer closes it first. Closing it ends nothing.
export async function closeAgentPanel(page: Page): Promise<void> {
  const close = page.locator("flow-agent-panel .agent-panel-header").getByRole("button", { name: "Close", exact: true });
  if (await close.isVisible().catch(() => false)) {
    await close.click({ timeout: 5000 }).catch(() => {});
    await pause(page, 1000);
  }
}

export async function closeAgentSettings(page: Page): Promise<void> {
  const back = page.locator("flow-agent-panel").getByRole("button", { name: "Back", exact: true });
  for (let i = 0; i < 3 && (await back.isVisible().catch(() => false)); i++) {
    await clearBackdrops(page);
    await back.click({ timeout: 5000 }).catch(() => {});
    await pause(page, 800);
  }
}

// The balance only shows inside the account panel. That panel also holds "Sign out": never touch anything else in it.
export async function readCredits(page: Page): Promise<number | undefined> {
  await dismissOverlays(page);
  await scrollToTop(page);
  await page.getByRole("button", { name: "Account details" }).click({ timeout: 5000 });
  const link = page.getByRole("link", { name: /Google Flow credits/ });
  try {
    await link.waitFor({ state: "visible", timeout: 5000 });
    const n = Number((await link.innerText()).replace(/[^\d]/g, ""));
    return Number.isNaN(n) ? undefined : n;
  } finally {
    await dismissOverlays(page);
    await pause(page, 300);
  }
}

export const settingsTrigger = (page: Page) => page.getByRole("button", { name: "Settings trigger" });

// Every finished tile carries its media id in data-media-id; some thumbnails also have it in the URL, but Flow
// serves signed /asb/ links with no uuid, so the attribute comes first and the URL is only a fallback.
// Video tiles at rest expose neither, and their signed thumbnail URL is re-signed over time - using it as a handle
// made old tiles look new. Titles are stable, so an id-less tile is identified by its title instead.
export const TILE_ID_JS = `(tile) => {
  if (tile.querySelector("flow-collection-tile")) return undefined;
  const media = tile.querySelector("img[data-media-id], video[data-media-id], img[src], video[src]");
  const id = media && (media.getAttribute("data-media-id") || media.getAttribute("src")?.match(/[0-9a-f]{8}-[0-9a-f-]{27}/)?.[0]);
  if (id) return id;
  const title = tile.getAttribute("aria-label");
  return title ? "title:" + title : undefined;
}`;

export async function mediaIds(page: Page): Promise<string[]> {
  return page.evaluate(
    (js) => [...document.querySelectorAll("flow-grid-tile-container")].map(eval(js)).filter(Boolean) as string[],
    TILE_ID_JS,
  );
}

// The grid is virtualised and the top bar hides once it is scrolled, so every step starts from the top,
// where new tiles appear.
export async function scrollToTop(page: Page): Promise<void> {
  await page.evaluate(() => document.querySelectorAll(".page-container").forEach((e) => (e.scrollTop = 0)));
  await pause(page, 400);
}

// Titles survive re-scans; the signed thumbnail URL used as a fallback handle does not (Flow re-signs it), so
// anything that has to find the same tile again should go through here.
export const tileOf = (page: Page, asset: FlowAsset) =>
  asset.name
    ? page.locator(`flow-grid-tile-container[aria-label="${asset.name.replace(/"/g, '\\"')}"]`).first()
    : mediaTile(page, asset.id!);

export const mediaTile = (page: Page, id: string) =>
  page
    .locator(
      id.startsWith("title:")
        ? `flow-grid-tile-container[aria-label="${id.slice(6).replace(/"/g, '\\"')}"]`
        : `flow-grid-tile-container:has([data-media-id="${id}"]), flow-grid-tile-container:has([src*="${id}"])`,
    )
    .first();

// A failed generation becomes a <flow-error-tile> ("Failed ... You have not been charged") with Flow's own Retry
// button. Old failures can sit anywhere in the grid, so only error tiles above the first already-known tile count.
export async function newErrorTiles(page: Page, known: Iterable<string>): Promise<number> {
  return page.evaluate(([ids, js]: [string[], string]) => {
    const seen = new Set(ids);
    let errors = 0;
    for (const tile of document.querySelectorAll("flow-grid-tile-container")) {
      const id = (eval(js) as (t: Element) => string | undefined)(tile);
      if (id && seen.has(id)) break;
      if (tile.querySelector("flow-error-tile")) errors++;
    }
    return errors;
  }, [[...known], TILE_ID_JS] as [string[], string]);
}

// Flow says WHY on the tile (".error-message-text"): a busy server, or a policy refusal such as "This prompt might
// violate our policies about generating prominent people". The second never succeeds on retry, so it must not be
// retried and the user must see Flow's own words, not a generic "failed".
export async function errorReason(page: Page): Promise<string> {
  return page
    .locator("flow-grid-tile-container flow-error-tile")
    .first()
    .evaluate((el) => ((el.querySelector(".error-message-text") as HTMLElement | null)?.innerText || (el as HTMLElement).innerText).replace(/\s+/g, " ").trim())
    .catch(() => "");
}
const POLICY = /polic|violat|prominent|safety|not allowed|guideline/i;

// Flow's Retry replaces the failed tile with a fresh render of the same prompt and settings, free of charge.
// Tiles produced by Agent mode only offer Delete, so the button may not be there at all.
async function retryErrorTile(page: Page, tile: Locator): Promise<boolean> {
  await hoverTile(page, tile);
  const retry = tile.getByRole("button", { name: "Retry" });
  if (!(await retry.isVisible({ timeout: 2000 }).catch(() => false))) return false;
  await retry.click({ timeout: 10_000 });
  await pause(page, 1500);
  await scrollToTop(page);
  return true;
}

// Big batches put more new tiles in the grid than Flow renders at once, so this walks down from the top, pressing
// Retry on every failed tile it meets, until it reaches a tile that existed before the job (or the end of the grid).
// Agent-mode failures offer no Retry button; the walk then stops and reports what it counted.
export async function retryNewErrorTiles(
  page: Page,
  known: Iterable<string>,
  dryRun = false,
): Promise<{ errors: number; reachedKnown: boolean; retried: number }> {
  const ids = [...known];
  let errors = 0;
  let retried = 0;
  let reachedKnown = false;
  let retryable = true;
  for (let pass = 0; pass < 80; pass++) {
    await scrollToTop(page);
    let found = false;
    for (let step = 0; step < 60 && !found && !reachedKnown; step++) {
      const state = await page.evaluate(([known, js]: [string[], string]) => {
        const seen = new Set(known);
        for (const tile of document.querySelectorAll("flow-grid-tile-container")) {
          const id = (eval(js) as (t: Element) => string | undefined)(tile);
          const name = tile.getAttribute("aria-label");
          if ((id && seen.has(id)) || (name && seen.has(name))) return "known";
          if (tile.querySelector("flow-error-tile")) return "error";
        }
        return "none";
      }, [ids, TILE_ID_JS] as [string[], string]);
      if (state === "known") reachedKnown = true;
      else if (state === "error") {
        found = true;
        errors++;
        if (dryRun) break;
        retryable = await retryErrorTile(page, page.locator("flow-grid-tile-container:has(flow-error-tile)").first());
        if (!retryable) break;
        retried++;
      } else {
        const moved = await page.evaluate(() => {
          const el = document.querySelector(".page-container");
          if (!el) return false;
          const top = el.scrollTop;
          el.scrollTop = top + el.clientHeight * 0.8;
          return el.scrollTop > top;
        });
        if (!moved) reachedKnown = true;
        await pause(page, 400);
      }
    }
    // A successful Retry reshuffles the grid (the new render jumps to the top), so the walk starts again.
    if (!found || dryRun || !retryable) break;
  }
  await scrollToTop(page);
  return { errors, reachedKnown, retried };
}

export type MediaKind = "image" | "video";

// New tiles that can be the result we are waiting for. Three things looked "new" here without being it (2026-10-09:
// 31 finished clips reported failed with "tile menu has no Download item. It offered: Delete"):
// - our OWN uploads (first/last frames, references - always named fm-<job>-...): an upload's tile shows up while it is
//   still processing and only gets its final id a moment later, after the "before" snapshot, so it read as new;
// - a tile of the wrong kind, such as the still that "Save frame" makes on the way to a continuation clip;
// - a tile still rendering ("NN%").
export async function freshMedia(page: Page, before: string[], kind?: MediaKind): Promise<string[]> {
  const tiles = await page.evaluate(
    (js) => {
      const idOf = eval(js) as (t: Element) => string | undefined;
      return [...document.querySelectorAll("flow-grid-tile-container")].map((t) => ({
        id: idOf(t),
        kind: t.querySelector("flow-video-tile") ? "video" : t.querySelector("flow-image-tile") ? "image" : "other",
        label: t.getAttribute("aria-label") ?? "",
        // For the first seconds after Start generation, before any "NN%" shows, a new video tile is titled with the
        // prompt itself and has no thumbnail; then it takes a short title of Flow's own and counts up; finished, it
        // has its thumbnail (watched live 2026-10-16, a 4 s clip: prompt title at 9 s, "0%" at 12 s, 100% at 34 s,
        // thumbnail at 35 s). The old test - no "NN%" means done - took the tile in those first seconds and lost a
        // user's clip. A video without its thumbnail counts as busy.
        busy:
          /\d+%/.test((t as HTMLElement).innerText) ||
          (!!t.querySelector("flow-video-tile") && !t.querySelector('img[alt="Generated video thumbnail"], video')),
      }));
    },
    TILE_ID_JS,
  );
  const ours = tiles.filter((t) => t.id && !before.includes(t.id) && !t.label.startsWith("fm-") && !t.busy && (!kind || t.kind === kind));
  return [...new Set(ours.map((t) => t.id!))];
}

export async function waitForNewMedia(page: Page, before: string[], count: number, timeoutMs: number, job?: Job, kind?: MediaKind): Promise<string[]> {
  const deadline = Date.now() + timeoutMs;
  let retriesLeft = job?.params.retries ?? 1;
  let failures = 0;
  let seen = "";
  while (Date.now() < deadline) {
    await pause(page, 2000);
    const fresh = await freshMedia(page, before, kind);
    // New tiles are listed first, so anything beyond the requested count is not ours.
    if (fresh.length >= count) {
      const picked = fresh.slice(0, count);
      // A video has no media id and is tracked by its title, which Flow may still change right after finishing: take
      // it only once the same titles show twice running, or the download looks for a name that no longer exists.
      const settled = !picked.some((id) => id.startsWith("title:")) || picked.join("|") === seen;
      if (settled) return picked;
      seen = picked.join("|");
      if (job) job.progress = "Flow is finishing the video";
      continue;
    }
    const progress = await page.evaluate(() =>
      [...document.querySelectorAll("flow-grid-tile-container")].slice(0, 8).map((t) => (t as HTMLElement).innerText.match(/\d+%/)?.[0]).filter(Boolean),
    );
    if (job) job.progress = progress.join(", ") || undefined;
    const errors = progress.length ? 0 : await newErrorTiles(page, before);
    if (!errors) continue;
    failures += errors;
    const reason = await errorReason(page);
    if (POLICY.test(reason)) {
      const hint = /prominent|public figure|celebrit/i.test(reason)
        ? " Flow thinks a face in this scene looks like a real, well-known person, usually one from an uploaded photo or a character made from one. Retrying will not change that: use a character drawn from a description (flow_character with `describe`) instead."
        : " Retrying the same prompt will not change that.";
      throw new Error(`Flow refused this generation on policy grounds: "${reason}" Nothing was charged.${hint}`);
    }
    if (retriesLeft > 0) {
      retriesLeft--;
      if (job) job.progress = "Flow failed, retrying";
      const retried = await retryErrorTile(page, page.locator("flow-grid-tile-container:has(flow-error-tile)").first());
      if (retried) continue;
    }
    if (fresh.length) return fresh;
    throw new Error(`Flow failed this generation ${failures} time(s) ("${reason || "Sorry, this image/video failed to generate"}"). Nothing was charged. Try again later or reword the prompt.`);
  }
  throw new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s waiting for Flow to finish.`);
}


export async function clickProjectNav(page: Page, item: string): Promise<boolean> {
  const button = page
    .getByRole("navigation", { name: "Project navigation" })
    .locator("button, a")
    .filter({ hasText: new RegExp(`${item}\\s*$`) })
    .first();
  if (!(await button.isVisible().catch(() => false))) return false;
  await button.click({ timeout: 5000 });
  await leaveSideMenu(page);
  return true;
}

// The left-hand menu is a Material drawer, and Escape shuts it whenever the keyboard focus is inside it. Clicking
// "All media" left the focus there, so the very next Escape (dismissOverlays runs before almost every step) shut the
// menu for the rest of the session: the user's menu vanished, "All media" was hidden from then on, and each later click
// on it waited out Playwright's 30 s default (traced with DEBUG=pw:api, 2026-10-13). Take the focus out first.
export async function leaveSideMenu(page: Page): Promise<void> {
  await page
    .evaluate(() => {
      const focused = document.activeElement as HTMLElement | null;
      if (focused?.closest("mat-sidenav")) focused.blur();
    })
    .catch(() => {});
}
export async function openProjectNav(page: Page, item: string): Promise<void> {
  if (await clickProjectNav(page, item)) return;
  // A page load shows the menu again in whatever state the user keeps it, and changes nothing about that choice.
  await page.goto(inEnglish(page.url()), { waitUntil: "domcontentloaded" });
  await pause(page, 3000);
  if (!(await clickProjectNav(page, item))) throw new Error(`Flow's left-hand menu is not showing, so "${item}" could not be opened. Show the menu in the Flow window and try again.`);
}

// All media: through the left-hand menu when it shows. When it does not (collapsed and scrolled away), the top bar's
// Filter menu does the same job: nothing ticked, newest first. `thorough` (the start of a job) checks that menu; a
// plain grid scan does not, so a hidden menu costs nothing.
export async function showAllMedia(page: Page, thorough = false): Promise<void> {
  if (await clickProjectNav(page, "All media").catch(() => false)) return;
  const filter = page.getByRole("button", { name: "Filtering and sorting options" });
  if (!thorough || !(await filter.isVisible().catch(() => false))) return;
  await filter.click({ timeout: 5000 }).catch(() => {});
  await pause(page, 600);
  const menu = page.locator(".cdk-overlay-container");
  if (await menu.locator("input[type=checkbox]:checked").count().catch(() => 0)) {
    await page.getByRole("button", { name: "Clear all filters" }).click({ timeout: 4000 }).catch(() => {});
    await pause(page, 600);
  }
  // New tiles must come first: everything that finds a fresh result looks at the top of the grid.
  const newest = menu.locator("label", { hasText: /^\s*Newest\s*$/ }).locator("input[type=radio]");
  if ((await newest.count().catch(() => 0)) && !(await newest.first().isChecked().catch(() => true))) {
    await newest.first().click({ force: true, timeout: 4000 }).catch(() => {});
    await pause(page, 600);
  }
  await page.keyboard.press("Escape");
  await clearBackdrops(page);
}

export async function ensureProjectGrid(page: Page): Promise<void> {
  await dismissOverlays(page);
  const root = page.url().match(/^https:\/\/[^/]+\/project\/[0-9a-f-]{36}/)?.[0];
  // Compared by path: an address ending in ?hl=en is already the grid.
  if (root && new URL(page.url()).pathname !== new URL(root).pathname) {
    await page.goto(inEnglish(root), { waitUntil: "domcontentloaded" });
    await pause(page, 2500);
  }
  await showAllMedia(page, true);
  await pause(page, 800);
  await scrollToTop(page);
}

// Drives one generation in the Flow tab and returns the downloaded file paths.

export async function createProject(title?: string): Promise<{ id: string; url: string; title: string }> {
  const page = await getFlowPage();
  await page.goto(inEnglish("https://flow.google.com/"), { waitUntil: "domcontentloaded" });
  const button = page.getByRole("button", { name: /new project/i }).first();
  await button.waitFor({ state: "visible", timeout: 30_000 }).catch(() => {
    throw new Error("Flow's home page shows no \"New project\" button. Check the Flow window is signed in.");
  });
  await button.click();
  await page.waitForURL(/\/project\/[0-9a-f-]{36}/, { timeout: 30_000 }).catch(() => {
    throw new Error("Pressed \"New project\" but Flow did not open a project within 30 s.");
  });
  const id = page.url().match(/\/project\/([0-9a-f-]{36})/)![1];
  const name = page.getByRole("textbox", { name: "Editable text" }).first();
  await name.waitFor({ state: "visible", timeout: 15_000 }).catch(() => undefined);
  if (title?.trim()) {
    await name.fill(title.trim()).catch(() => undefined);
    await name.press("Enter").catch(() => undefined);
    await page.waitForTimeout(1200);
  }
  const shown = (await name.inputValue().catch(() => "")) || title || "";
  return { id, url: `https://flow.google.com/project/${id}`, title: shown };
}
