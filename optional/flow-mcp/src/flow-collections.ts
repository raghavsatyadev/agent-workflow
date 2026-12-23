import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import type { Locator, Page } from "playwright-core";
import { HOME_DIR, getFlowPage, inEnglish } from "./chrome.js";
import { step } from "./flow-agent-session.js";
import { downloadsNow, extensionOf, hoverTile, renameTile, useOwnDownloadDir, waitForDownloadedFile } from "./flow-download.js";
import { TILE_ID_JS, clearBackdrops, clickProjectNav, closeWhatsNew, dismissOverlays, ensureProjectGrid, getFlowState, leaveSideMenu, mediaIds, mediaTile, pause, scrollToTop, showAllMedia } from "./flow-ui.js";
import { extractZip } from "./platform.js";
import type { Job } from "./queue.js";

const SELECT_KEY = process.platform === "darwin" ? "Meta" : "Control";

export class CollectionError extends Error {}

const collectionEntry = (page: Page, name: string) =>
  page.getByRole("list", { name: "Collections" }).getByRole("button", { name, exact: true });

async function ensureCollection(page: Page, name: string): Promise<Locator> {
  const entry = collectionEntry(page, name);
  if (await entry.isVisible().catch(() => false)) return entry;
  if (await entry.count().catch(() => 0)) {
    // It exists but the Library section is folded away.
    await page.getByRole("button", { name: "Toggle library" }).click({ timeout: 4000 }).catch(() => {});
    await leaveSideMenu(page);
    await pause(page, 600);
    if (await entry.isVisible().catch(() => false)) return entry;
  }
  const create = page.getByRole("button", { name: "Create collection" });
  if (!(await create.isVisible().catch(() => false)))
    throw new CollectionError('Flow\'s left-hand menu shows no "Create collection" button, so the images could not be gathered into one download.');
  await create.click({ timeout: 5000 });
  const box = page.getByRole("textbox", { name: "Rename item" }).first();
  await box.waitFor({ state: "visible", timeout: 8000 }).catch(() => {
    throw new CollectionError("Flow made a collection but offered no name box for it.");
  });
  await box.fill(name);
  await box.press("Enter");
  await leaveSideMenu(page);
  await pause(page, 1000);
  if (!(await entry.isVisible().catch(() => false))) throw new CollectionError(`The new collection "${name}" does not show in Flow's left-hand menu.`);
  return entry;
}

const isSelected = (tile: Locator) => tile.locator(".selected").count().then((n) => n > 0, () => false);

async function selectClick(page: Page, tile: Locator): Promise<void> {
  await tile.scrollIntoViewIfNeeded().catch(() => {});
  const box = await tile.boundingBox();
  if (!box) return;
  // Upper middle of the tile: clear of the hover buttons in the corners and the title along the bottom.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.4);
  await pause(page, 120);
  await page.keyboard.down(SELECT_KEY);
  await page.mouse.down();
  await page.mouse.up();
  await page.keyboard.up(SELECT_KEY);
  await pause(page, 220);
}

// Selects exactly these tiles (anything selected before is let go first) and returns the last one selected, which is
// on screen and becomes the drag handle.
async function selectTiles(page: Page, ids: string[]): Promise<string | undefined> {
  for (const tile of await page.locator("flow-grid-tile-container:has(.selected)").all()) {
    const id = await tile.evaluate((t, js) => (eval(js) as (t: Element) => string | undefined)(t), TILE_ID_JS).catch(() => undefined);
    if (!id || !ids.includes(id)) await selectClick(page, tile);
  }
  await scrollToTop(page);
  const left = new Set(ids);
  let last: string | undefined;
  for (let step = 0; step < 200 && left.size; step++) {
    for (const id of [...left]) {
      const tile = mediaTile(page, id);
      if (!(await tile.count())) continue;
      if (!(await isSelected(tile))) await selectClick(page, tile);
      if (await isSelected(tile)) {
        left.delete(id);
        last = id;
      }
    }
    if (!left.size) break;
    const moved = await page.evaluate(() => {
      const el = document.querySelector(".page-container");
      if (!el) return false;
      const before = el.scrollTop;
      el.scrollTop = before + el.clientHeight * 0.8;
      return el.scrollTop > before;
    });
    if (!moved) break;
    await pause(page, 700);
  }
  // The handle has to be on screen for the drag.
  if (last) await mediaTile(page, last).scrollIntoViewIfNeeded().catch(() => {});
  return last;
}

async function dragSelectionTo(page: Page, handle: string, entry: Locator): Promise<void> {
  const tile = await mediaTile(page, handle).boundingBox();
  const target = await entry.boundingBox();
  if (!tile || !target) throw new CollectionError("The images or the collection were not on screen for the drag.");
  const x = tile.x + tile.width / 2;
  const y = tile.y + tile.height * 0.4;
  await page.mouse.move(x, y);
  await page.keyboard.down(SELECT_KEY);
  await page.mouse.down();
  await page.mouse.move(x + 8, y + 8, { steps: 4 });
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 20 });
  await pause(page, 500);
  await page.mouse.up();
  await page.keyboard.up(SELECT_KEY);
  await pause(page, 1500);
}

// Media ids inside the open collection view (small, but walked like the grid in case it is long).
async function idsInView(page: Page): Promise<Set<string>> {
  const ids = new Set<string>();
  await scrollToTop(page);
  for (let step = 0; step < 100; step++) {
    for (const id of await mediaIds(page)) ids.add(id);
    const moved = await page.evaluate(() => {
      const el = document.querySelector(".page-container");
      if (!el) return false;
      const before = el.scrollTop;
      el.scrollTop = before + el.clientHeight * 0.8;
      return el.scrollTop > before;
    });
    if (!moved) break;
    await pause(page, 600);
  }
  return ids;
}

async function openCollection(page: Page, name: string): Promise<void> {
  await ensureProjectGrid(page);
  const entry = await ensureCollection(page, name);
  await entry.click({ timeout: 5000 });
  await leaveSideMenu(page);
  await page.waitForURL(/\/collection\//, { timeout: 15_000 }).catch(() => {
    throw new CollectionError(`Flow did not open the collection "${name}".`);
  });
  await pause(page, 2500);
}

// In the collection's own view: top bar More options -> Download collection -> one ZIP.
async function downloadOpenCollection(page: Page, timeoutMs: number): Promise<string> {
  await useOwnDownloadDir(page);
  await page.mouse.move(2, 2); // no tile toolbar may be showing: tiles have their own "More options"
  // Flow hides its top bar once the grid is scrolled, and counting the collection scrolls it.
  await scrollToTop(page);
  await pause(page, 600);
  const before = downloadsNow();
  // The top bar's own button lives in <flow-more-options-menu>; every tile in the collection also carries a hidden
  // "More options", and .first() picked one of those once the collection held 20 (click timed out).
  await page.locator("flow-more-options-menu").getByRole("button", { name: "More options", exact: true }).first().click({ timeout: 8000 });
  const item = page.getByRole("menuitem", { name: "Download collection" });
  if (!(await item.waitFor({ state: "visible", timeout: 6000 }).then(() => true, () => false))) {
    await page.keyboard.press("Escape").catch(() => {});
    throw new CollectionError('The collection\'s menu has no "Download collection".');
  }
  await item.click();
  const zip = await waitForDownloadedFile(page, before, timeoutMs).catch(() => {
    throw new CollectionError("Flow was asked for the collection's ZIP but no file arrived.");
  });
  if (extensionOf(zip) !== ".zip") throw new CollectionError(`Flow's collection download was not a ZIP (${extensionOf(zip)}).`);
  return zip;
}

// Unpacks a collection ZIP. With `wanted`, each image is saved as its stem (matched by the media id in its name);
// without, every image keeps its own name. Returns the saved files and the ids that were not in the ZIP.
function unpackCollection(zip: string, dir: string, wanted?: { id: string; stem: string }[]): { files: string[]; saved: Map<string, string> } {
  const work = mkdtempSync(join(tmpdir(), "flow-collection-"));
  try {
    const entries = extractZip(zip, work);
    const files: string[] = [];
    const saved = new Map<string, string>();
    if (!wanted) {
      mkdirSync(dir, { recursive: true });
      for (const p of entries) {
        const dest = join(dir, basename(p, extname(p)).replace(/[^\w.-]+/g, "_") + extensionOf(p));
        copyFileSync(p, dest);
        files.push(dest);
      }
      return { files, saved };
    }
    const byId = new Map<string, string>();
    for (const p of entries) {
      const tag = basename(p, extname(p)).match(/_([0-9a-f]{8})$/)?.[1];
      if (tag) byId.set(tag, p);
    }
    for (const w of wanted) {
      const p = byId.get(w.id.slice(0, 8));
      if (!p) continue;
      const dest = `${w.stem}${extensionOf(p)}`;
      copyFileSync(p, dest);
      files.push(dest);
      saved.set(w.id, dest);
    }
    return { files, saved };
  } finally {
    rmSync(work, { recursive: true, force: true });
    rmSync(zip, { force: true });
  }
}

// Moves these grid images into the collection `name` and fetches them all in one ZIP, each saved as its stem.
// Never falls back to another way of downloading (the user's rule: a failed step stops and says so): it throws a
// CollectionError naming where the images are.
export async function collectAndDownload(page: Page, job: Job | undefined, name: string, wanted: { id: string; stem: string }[]): Promise<Map<string, string>> {
  try {
    return await collectAndDownloadOnce(page, job, name, wanted);
  } catch (err) {
    // Any failure in here (a Playwright timeout included) is a download problem, never a reason to generate again.
    if (err instanceof CollectionError) throw err;
    await ensureProjectGrid(page).catch(() => {});
    throw new CollectionError(`Gathering the images into the collection "${name}" stopped: ${(err as Error).message.split("\n")[0]}`);
  }
}

async function collectAndDownloadOnce(page: Page, job: Job | undefined, name: string, wanted: { id: string; stem: string }[]): Promise<Map<string, string>> {
  const ids = wanted.map((w) => w.id);
  let inside = new Set<string>();
  // A collection made earlier in this batch may already hold some of them (they are no longer in All media then).
  await ensureProjectGrid(page);
  if (await collectionEntry(page, name).count().catch(() => 0)) {
    await openCollection(page, name);
    inside = await idsInView(page);
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const todo = ids.filter((id) => !inside.has(id));
    if (!todo.length) break;
    await ensureProjectGrid(page);
    const entry = await ensureCollection(page, name);
    if (job) step(job, `selecting ${todo.length} image(s) for the collection`);
    const handle = await selectTiles(page, todo);
    if (!handle) throw new CollectionError(`None of the ${todo.length} image(s) could be selected in Flow's grid.`);
    if (job) step(job, `moving ${todo.length} image(s) into the collection "${name}"`);
    await dragSelectionTo(page, handle, entry);
    await openCollection(page, name);
    // the collection page lists images moved in during this visit only after a fresh load (same cause as the ZIP)
    await page.goto(inEnglish(page.url()), { waitUntil: "domcontentloaded" });
    await page.locator("flow-grid-tile-container").first().waitFor({ state: "visible", timeout: 20_000 }).catch(() => {});
    await pause(page, 2000);
    inside = await idsInView(page);
  }
  if (!page.url().includes("/collection/")) {
    await openCollection(page, name);
    inside = await idsInView(page);
  }
  const notMoved = ids.filter((id) => !inside.has(id));
  if (notMoved.length) {
    await ensureProjectGrid(page).catch(() => {});
    throw new CollectionError(
      `${notMoved.length} of ${ids.length} image(s) would not go into the collection "${name}"; they are still in All media. ` +
        `Nothing was downloaded one by one instead.`,
    );
  }
  // Flow builds the ZIP in the page from the images it has loaded, and one that has only just arrived can be left out
  // (2026-11-07: 1 of 2 missing, both there on the next try). So the ZIP is checked against the list and the
  // collection downloaded again for whatever is missing.
  // Which image becomes which file, written down first: if the download stops, downloadCollection can still name
  // every file after its scene instead of Flow's title.
  writeManifest(name, wanted);
  const saved = new Map<string, string>();
  let pending = wanted;
  const here = page.url();
  for (let attempt = 0; attempt < 4 && pending.length; attempt++) {
    // The collection page only lists images moved in during this visit once it is loaded afresh: without a reload
    // its ZIP held 8 of 20 three times running; after one, all 20.
    if (attempt) await pause(page, attempt * 5000);
    await page.goto(inEnglish(here), { waitUntil: "domcontentloaded" });
    await page.locator("flow-grid-tile-container").first().waitFor({ state: "visible", timeout: 20_000 }).catch(() => {});
    await pause(page, 2500);
    if (job) step(job, `downloading the collection "${name}" as one ZIP${attempt ? ` (again, for ${pending.length} missing)` : ""}`);
    const zip = await downloadOpenCollection(page, 60_000 + ids.length * 3000);
    for (const [id, file] of unpackCollection(zip, "", pending).saved) saved.set(id, file);
    pending = pending.filter((w) => !saved.has(w.id));
  }
  await ensureProjectGrid(page).catch(() => {});
  if (pending.length)
    throw new CollectionError(`The collection "${name}" downloaded 4 times, but ${pending.length} of ${ids.length} image(s) were never in its ZIP.`);
  return saved;
}

const MANIFESTS = join(HOME_DIR, "collections");
const manifestFile = (name: string) => join(MANIFESTS, `${name.replace(/[^\w.-]+/g, "_")}.json`);

function writeManifest(name: string, wanted: { id: string; stem: string }[]): void {
  mkdirSync(MANIFESTS, { recursive: true });
  const old = existsSync(manifestFile(name)) ? (JSON.parse(readFileSync(manifestFile(name), "utf8")) as { id: string; stem: string }[]) : [];
  const merged = [...old.filter((o) => !wanted.some((w) => w.id === o.id)), ...wanted];
  writeFileSync(manifestFile(name), JSON.stringify(merged, null, 1));
}

// The whole collection in one ZIP. A collection made by an image batch is saved under the batch's scene names (its
// manifest says which image is which scene) in the batch's own folder; any other collection keeps Flow's titles in
// `dir`.
export async function downloadCollection(name: string, dir: string): Promise<string[]> {
  const state = await getFlowState();
  if (!state.signedIn || !state.inProject) throw new Error(state.hint);
  const page = await getFlowPage();
  await openCollection(page, name);
  await page.goto(inEnglish(page.url()), { waitUntil: "domcontentloaded" });
  await pause(page, 3000);
  const zip = await downloadOpenCollection(page, 300_000);
  const manifest = existsSync(manifestFile(name)) ? (JSON.parse(readFileSync(manifestFile(name), "utf8")) as { id: string; stem: string }[]) : undefined;
  const out = unpackCollection(zip, dir, manifest);
  await ensureProjectGrid(page).catch(() => {});
  return out.files;
}

// Flow titles clips itself and happily reuses a title: two takes of the same scene both came back as "Woman climbing
// granite wall", which makes a clip impossible to identify by name and cost real time tonight. Renaming each finished
// tile to our own scene name fixes it at the source - the user's suggestion, and the right one.
