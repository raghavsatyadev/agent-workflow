# Studio UI, Batch Recovery, Collections & Flow Updates (Oct–Dec 2026)

> Read when: editing studio/, agent batch matching/collections/retries, low_extend, or updating selectors after Flow web releases.

- COMPACT STUDIO (2026-10-13, the user found it "too big and bulky"): one density pass over the CSS, same look (stripe,
  display font, orange tally, button styles). Floors kept on purpose: body and input text >= 16 px (iOS zooms into
  smaller inputs; the global mobile-first rule), buttons and segments >= 38-46 px tall. Title on one line, 12 px
  stripe, inputs 17 px with 10 px padding, labels 13 px, cards 14 px padding, headings 30 px, Roll bar 56 px. Pages
  are 23-35% shorter on a phone. It also fixed a sideways scroll: at 390 px wide the old page was 427 px (checked with
  a headless shot); every tab now fits at 375 px. Re-check with full-page headless shots per tab at 390 and 1440 wide
  and an overflow scan (elements whose right edge passes the viewport, tabs row excluded).
- GALLERY VIEWER (2026-10-13): Close and Move to Trash sat UNDER the media, and a tall clip (74vh) plus a wrapped path
  pushed them off screen. They are now a bar on top, and every clip and still plays in one fixed black frame
  (min(96dvh - 150px, 720px) tall, 960 px wide max, object-fit contain), so the viewer is the same size whatever is
  open. Dialogs were also stuck in the top-left corner: the `*{margin:0}` reset kills <dialog>'s centring, so dialog
  has margin:auto again. Close carries autofocus; showModal otherwise focused the red Trash button.
- AGENT BATCHES + THE LEFT-HAND MENU (2026-10-13). An 11-image flow_agent_images run in another session failed at
  once with "Could not switch Agent mode on" and made nothing. Flow was NOT redesigned (I first claimed it was; the
  user corrected me): the left "Project navigation" (All media, Images, Videos, Characters, Scenes, Uploads, Tools,
  Trash, Collapse) is where it always was. What was found, live:
  1. ESCAPE SHUTS THE LEFT MENU. It is a Material drawer (mat-sidenav), and Escape closes it whenever the keyboard focus
     is inside it. Clicking "All media" left the focus there, so the next dismissOverlays Escape shut the menu for the
     rest of the session (the user's menu vanished; traced with DEBUG=pw:api plus a second connection watching the
     menu). "All media" was then hidden and every later click on it waited out Playwright's 30 s default: a 3-image
     agent batch took 6.4 min. leaveSideMenu() blurs the focus after each menu click and before every dismissOverlays
     Escape. A page load restores the drawer to the saved state (localStorage flow-sidenav-collapsed, shared by every
     project in that Chrome).
  2. Collapse turns the menu into a strip of icons with no labels; getByText found nothing visible. clickProjectNav()
     matches the button by its text, which holds icon name and label in both states; openProjectNav() reloads once if
     the menu still is not showing. showAllMedia() falls back to the top bar's Filter menu (`Filtering and sorting
     options`: tick boxes, `Clear all filters`, Sort by Newest/Oldest) only when the menu cannot be used.
  3. The top bar also has a gear `Settings` ("View settings": Grid/Batch layout, tile size, toggles), so an unscoped
     getByRole("button", { name: "Settings" }) matched it AND the agent's Settings: strict-mode error. Scoped to
     `flow-base-prompt-box`.
  4. Some menus ignore Escape (the agent panel's model menu did) and leave `cdk-overlay-backdrop settings-menu-backdrop`
     over the page, swallowing every click, the Agent chip's included. dismissOverlays clicks showing backdrops away
     (closes the menu, picks nothing); setAgentMode clears them and closes the agent settings panel (`flow-agent-panel`
     -> `Back`; Escape does not close it, and while open it hides the Agent chip) before each try, and its error quotes
     what intercepted the click. If agent mode still cannot be used, every scene goes the one-by-one route.
  Progress names each step; FLOW_MCP_DEBUG=1 prints timed steps on stderr. Image models are now Nano Banana Pro,
  Nano Banana 2 Lite and Nano Banana 2.1 (all 0 credits at x1); plain "Nano Banana 2" is gone. The user's call: images
  ALWAYS default to the newest; newestNanoBanana() picks the highest version number that is not Lite from Flow's own
  menu, for image jobs with no model, "Nano Banana" or "Nano Banana 2", and for the agent's image default.
  Verified live, 0 credits: three 3-image batches (all from the agent, right order; 90 s each once All media stopped
  waiting, against 6.4 min), a batch with a scene forced missing (asked again, then one by one, composer moved from
  2 Lite to 2.1), and with the menu open and collapsed: flow_characters 6.6 s, flow_assets 5.6 s (was 15.5), the menu
  still open afterwards. Afterwards Flow had agent mode off, confirm back on Always, no backdrop, panel closed.
- RENAMED VIDEO NOT FOUND (2026-10-15, reported by a user of the public repo): "locator.waitFor: Timeout 30000ms
  exceeded ... flow-grid-tile-container[aria-label="<the prompt>"]". A video tile at rest has no media id, so TILE_ID_JS
  hands back "title:<Flow's title>"; runGeneration then renamed the tile to <project>-<stem> and asked downloadMedia
  for the OLD title, which no longer existed. The clip was finished and renamed in Flow (credits spent, file not
  downloaded). Now the handle follows the rename, and a tile that cannot be found again says so in words and points at
  flow_download. Not re-run on a paid clip yet; images are unaffected (they carry data-media-id).
  SAME USER, AFTER UPDATING (2026-10-16): "could not be found again in the grid (looked for "<the prompt>")". Watched
  live on a paid 4 s Omni clip (4 credits, user's OK), logging the top tile every second: 9 s titled with the PROMPT,
  no thumbnail, NO "NN%" yet; 12 s Flow's own short title ("Paper boat drifting across pond") and "0%"; 34 s "100%";
  35 s img[alt="Generated video thumbnail"]; 36 s the % gone. The old rule (no "NN%" = finished) took the tile in
  those first seconds, so the rename failed and the prompt-title then vanished. (The user guessed "after 100%"; it is
  the start.) freshMedia now counts a video tile without its thumbnail (or a <video>) as busy, and waitForNewMedia
  takes title-tracked tiles only once the same titles show on two polls running. Same clip with the fix: done in
  48 s, renamed SettleTest-scene-01, 4.0 s file downloaded.
- RETRY ONLY THE FAILED IMAGES (2026-10-18, the user's request). A batch that ends "done" with some scenes still
  failed (after the agent was asked again and the one-by-one route) now records job.failed_scenes (scene numbers).
  flow_retry on such a job queues a NEW agent batch of just those scenes with agent_numbers, so they save as scene-07,
  scene-12 (numberOf() in agentRound and the one-by-one fallback); the list moves to the new job so it is never retried
  twice. The Monitor shows "Retry N failed image(s)" on that batch (before, Retry only showed on failed jobs, and would
  have re-run the whole batch). The note now starts with "still failed: ..." (the panel clamps notes to two lines).
  Test hooks: FLOW_MCP_SIMULATE_MISSING=n drops scene n from agent rounds, FLOW_MCP_SIMULATE_FAILED=n skips its
  one-by-one rerun; neither applies to a retry batch. Verified live, 0 credits: 3 scenes with 2 forced to fail ->
  done with scene-01/03 and "still failed: scene 2", the panel button pressed in a headless panel -> only scene-02
  made -> folder 01, 02, 03; the button gone afterwards.
- TRASH GUARD WAS BLIND TO DUPLICATES: scanGrid keeps one entry per title, so trashAsset's "two items share this name"
  check never fired and it trashed one of several same-titled tiles. countTitled() counts copies by media id (images)
  and by how many show at once (id-less videos). Verified: three "Red fox sitting in snow" -> refused.
- BULK DOWNLOAD PACE (2026-10-19, the user's call: "trim down to random 4-4.4"). A 20-image agent batch took 231 s,
  113 s of it downloads at ~5.6 s each, all in the steps around Flow's tile menu (More options -> Download -> 1K
  Original size): a grid re-scan before every tile, hoverTile's fixed 900 ms, waitForDownloadedFile polling once a
  second (two equal sizes = 2 s minimum), and a fixed 800 ms after. Now: no re-scan when the tile is already mounted,
  a 250 ms hover then a wait for the More options button itself (locator.isVisible({ timeout }) does NOT wait - it
  answers at once), 250 ms polling, and each download held to a random 4-4.4 s (downloadPace). Measured on 6 images:
  4.2, 4.1, 4.2, 4.0, 4.4, 4.4 s, all 1024x1024 originals in scene order. Other hoverTile callers keep 900 ms.

- COLLECTIONS = ONE DOWNLOAD FOR A WHOLE BATCH (mapped live 2026-11-07, the user's idea). Left menu "Library" ->
  `Create collection` adds an entry to list "Collections" with textbox "Rename item" (fill + Enter). Cmd+click (Ctrl
  on a PC, not checked) selects grid tiles (an inner `.selected`; no checkbox, the hover bar is only Favorite / Reuse
  prompt / More options); dragging one selected tile WITH the key held drops the whole selection on a collection entry
  (without the key only the dragged tile goes). Adding MOVES the images out of All media; the collection shows in the
  grid as `<flow-collection-tile>` (TILE_ID_JS and scanGrid now skip it: its thumbnail changes as items are added, so it
  passed for a new image). Collection view `/project/<id>/collection/<uuid>`: the top bar's `More options` (NOT
  "More options for the project", which holds Delete) -> `Download collection` -> one ZIP built in the page (blob: URL)
  of the 1K originals, each `<title, spaces as _>_<first 8 chars of the media id>.jpg`. Flow can leave out an image that
  has only just arrived (1 of 2 missing once, both there a moment later), so collectAndDownload checks the ZIP against
  the list and downloads again, up to 3 times. Agent batches with original quality now go: match tiles -> collection
  `<folder>-<job id>` -> one ZIP. A collection failure stops the batch (CollectionError) and never re-downloads one by
  one or re-generates; flow_download `collection` fetches a whole collection. And when Agent mode fails outright, the
  batch now stops with the reason instead of making every image one by one (the user: "I always see you creating one by
  one"). 3 images: 17 s end to end, most of it page loads.
- STYLE REFERENCES CONTAMINATE CUT-OUTS (2026-11-07, Gran Colombia set): a 17-image agent batch with ONE style
  reference (a ball in a hat on a map) asked for balls alone on pure green, faceless and bare-headed; 10 of 13 came
  back on the reference's map, 6 wore its hat, some had faces, and "the hat on its own" was a ball wearing it. The agent
  copies a reference's background and props whatever the words say. Green-screen cut-outs go WITHOUT a reference.
- AGENT BATCH MATCHING + COLLECTION CHECK (2026-11-07): (1) 8 scenes sharing one long style paragraph matched 1 of 7
  pictures: the shared words drowned each scene's own. matchScenes now drops words that 60%+ of the scenes share and
  matches on the rest at a 0.3 threshold (unit-checked: 4/4 right). (2) After the drag, the collection page did not
  list the just-moved images until reloaded, so the tool thought the move failed and then tried to re-select images no
  longer in the grid ("None of the 1 image(s) could be selected"). It now reloads the collection before counting.
- FLOW UPDATE (mapped live 2026-11-21, nothing spent). (1) The agent switch is now `Flow Agent` (a `.switch` button with
  aria-pressed; was `Agent`), its prompt box reads "Describe your goal", and its settings button is `Agent settings`
  (was `Settings`). agentToggle() matches /^(Flow )?Agent$/. (2) The agent settings panel (`flow-agent-panel`) keeps the
  Confirm radios (Always/Never) but has NO Save button any more: every change saves as it is made. Image defaults sit
  one level deeper behind the button "Image defaults <model>, <aspect>, <n> output" (radiogroup "Model" with radios
  "🍌 Nano Banana 2.1" etc., aspect radios, x1-x4, Thinking level), with its own Back; closeAgentSettings presses Back
  up to three times. There is also "Video defaults" and a project "Memory". (3) New video model **Omni 1.2 Flash**,
  Flow's default, with a `Length` slider (input type=range 0..12 = 3..15 s; the popover shows "Length N Sec") instead
  of the 4s/6s/8s/10s radios. pickDuration moves it by keys from Home and checks the "N Sec" text. Quotes, 720p:
  3 credits a second to 10 s, then 6 (4=12, 8=24, 10=30, 11=36, 15=60); 360p: 1 a second to 10 s, then 2 (12=14,
  15=20). Omni 1.1 Flash still has the radios (10 s 720p = 15). The model menu marks Omni 1.1 Flash, Veo 3.1 - Fast
  and Veo 3.1 - Quality "Leaving Dec 5" (pickModel matches by includes, so the suffix is harmless). (4) Image mode has
  a new "Thinking level" (Low/Medium/High) for Nano Banana 2.1; not driven. (5) Unchanged: `.ProseMirror` prompt box
  ("What do you want to create?"), Clear prompt, Settings trigger, Start/End (+ "Swap first and last frames"), the
  ingredients picker and its tabs (Uploads included), Add media menu (Upload, New collection, Create character, New
  scene), tile menu and the Download submenu (1K/2K; 4K disabled). The left menu of a project with no videos or
  uploads shows no Videos/Uploads entries, plus a new `Create tool`. Checked with a test MCP: lengths quoted 21
  (Omni 1.2 7 s 720p), 14 (12 s 360p) and 10 (Omni 1.1 6 s) with max_credits 0, and a free image made end to end; then a 5-image agent batch (5 of 5 from the agent, in order, agent off and confirm back on Always afterwards, 0 credits) and one paid Omni 1.2 Flash clip, 3 s at 360p for 3 credits (the user's OK): 360x640, 3.0 s with sound, clean at 8 frames a second.
- EXTEND (mapped live 2026-11-24; BUILT as `flow_extend` / runExtend, verified the same day). Click a video tile -> /project/<id>/edit/<uuid> (the
  scene editor; buttons unchanged since 2026-11-21). The timeline clip is `.timeline-contents [cdkdrag]` (class `clip`;
  right-click menu: Copy, Paste, Save to Project, Download, Delete). The `+` after it is button `Add clip`, which now
  opens a menu: `Add clip` and `Extend` (menuitem text "keyboard_double_arrow_right Extend", so match /Extend/).
  Extend mode: a grey "Extend" block appears after the clip on the timeline, the prompt box becomes textbox
  "What happens next?", the chips read `Settings trigger` "4s", "Omni 1.2 Flash" and `Exit extend mode` ("Extend x").
  The Settings trigger opens slider `Extend Length` (input range min 3, max 10, step 1, value = seconds, default 4)
  with the quote link "<N> credits": 1 credit a second on a 360p clip (3 s = 3 ... 10 s = 10); a 720p clip not yet
  quoted. `Exit extend mode` leaves it with nothing added. Two paid runs (3 credits each, the user's OK): rendering takes
  ~40 s, the timeline clip carries class `is-extend-generating` and the view shows "NN%"; then "Total duration" grows,
  a `Redo Extend` button appears, and the result is the SAME clip in the SAME grid tile (a "stacks" icon, no new tile),
  so downloading that tile gives the whole longer clip: 3 -> 6 -> 9.0 s, joins seamless at 8 frames a second. Escape
  with no popover open LEAVES the editor, so runExtend presses it only while the slider shows. core.extend frames the
  prompt the way the user's own extensions worked: "Continue the scene seamlessly for N seconds ..." + "Keep the same
  characters, look, style, lighting and camera" unless the prompt already says so.
- DOCKED AGENT PANEL (2026-11-24): an agent conversation now stays open as a panel on the right (`flow-agent-panel`
  with `.agent-panel-header`: "Open session history", "Agent settings", "Close"); while it shows, the page's prompt box,
  Settings trigger and Flow Agent switch are gone. One appeared mid-session with a "Develop a storyboard" conversation
  nobody typed, and agent mode was found ON. closeAgentPanel() presses its Close (ends nothing); runGeneration and
  runExtend close it and switch the agent off before starting, setAgentMode closes it on every try, and
  closeAgentSession closes it too. With the agent on and no conversation the composer reads "What's next?".
- RETIRED MODELS REMOVED (2026-12-04, the user's call): Omni 1.1 Flash, Veo 3.1 Fast and Veo 3.1 Quality leave Flow on
  2026-12-05. Studio lists only Omni 1.2 Flash and Veo 3.1 - Lite, and a panel whose saved state names a retired model
  switches to the default at load (without that VIDEO_COST[model] is undefined and the whole page dies). Omni 1.2
  tripled the price of an 8 s 720p clip (24, was 12), so the guides' examples are now 360p. From Google's help page
  (support.google.com/flow/answer/16526234): Extend is 1 credit a second at 360p and 3 at 720p, and needs a paid AI plan;
  upscaling to 1080p is free up to 10 s, then 1 credit a second, also paid plans only. There is no audio or
  text-to-speech price because Flow makes no audio on its own; voices work only inside video generations.
- NEVER TOUCH THE OPEN FLOW WINDOW JUST TO LOOK SOMETHING UP (2026-12-02): it is shared by every chat and app. Read
  Google's help pages instead.
- DESKTOP FILES (2026-12-06): another app's agent batch failed with "EPERM: operation not permitted, copyfile
  '~/Desktop/.../style_ref.png' -> '/tmp/flow-mcp-.../fm-...png'": the owner process (Claude Desktop's own
  flow-mcp) may not read the folders macOS protects per app. uploadAsset now goes through stageCopy (copyfile, then a
  plain read, then an error saying to copy the file outside Desktop/Documents/Downloads), and RemoteCore copies any
  first_frame/last_frame/reference_images/image under those folders into HOME_DIR/uploads/ho-* (one copy per file per
  call, pruned after 7 days) before handing the job to the owner. Tested with a locked file and the real Desktop
  reference. Not yet seen live in the owner, which still runs the Dec 4 code.
- DEC 2026 FLOW UPDATE (mapped live 2026-12-06 in a separate tab on a test project, the user's window untouched,
  0 credits). Changelog "Side-by-side Tools and more aspect ratios for image generation", 12/4/2026.
  1. "WHAT'S NEW" POPUP = the real cause of another app's six failed image jobs ("waiting for Settings trigger"). After an
     update Flow opens dialog "What's new" (`flow-change-log-modal`, backdrop "blurred-backdrop") over the project ONCE:
     an iframe of slides (gstatic .../flow/changelogs/<id>.html; `Next`/`Back` are labels with role=button over
     `.page-radio` inputs, and it posts {type:"changelog-slide", slideIndex, totalSlides} to the page). Escape and the
     backdrop do nothing and `Get started` stays DISABLED until the last slide has been shown; `View all changelogs`
     closes it but leaves for /changelogs (which is where the user's window ended up). dismissOverlays now calls
     closeWhatsNew: Next until Get started enables, press it (0.8 s, verified on the popup reopened from /changelogs);
     else View all changelogs and load the project again; else a plain-words error.
  2. IMAGE ASPECT IS A MENU NOW, in the composer AND in the agent's Image defaults: button "Aspect ratio: 16:9" opens
     menuitemradio items "8:1 Wide banner", "4:1 Panoramic", "21:9 Cinematic", "16:9 Widescreen", "3:2 Photo",
     "4:3 TV", "5:4 Print", "1:8 Skyscraper", "1:4 Tall banner", "9:16 Stories", "2:3 Poster", "3:4 Portrait",
     "4:5 Social", "1:1 Profile"; picking one closes only the menu. The old radio lookup would have failed every image
     job with a ratio. pickAspect handles both places; video mode still has radios 16:9 / 9:16.
  3. The nine NEW ratios are Nano Banana 2.1 only: picking one switches Pro or 2 Lite to 2.1 and REMOVES the model menu
     ("Select model family"), so pickModel accepts that for the default model and core refuses a named other model
     with a new ratio up front. Measured: 21:9 = 1584x672, 4:5 = 928x1152, agent 3:2 = 1264x848 (3 of 3 from the agent).
  4. TOOLS: left menu "Tools" -> /project/<id>/tools (library: Image Editor, Mockup, Shot Explorer...); a Tool opens
     full screen at /project/<id>/tool/<uuid>?mode=APP (`Dock to side panel`, `Done`, `Back`) or docked beside the grid
     at ?tool=<uuid> (`Close tool panel`, `Expand to fullscreen`, `Reset tool and clear media`). Docked, the composer and
     its Settings trigger stay usable, but the Tool's "Tool Builder" prompt box stays mounted in `flow-applet-keep-alive`,
     so a bare ".ProseMirror" matched TWO boxes (typePrompt would have hit a strict-mode error). composerBox() =
     "flow-project-page flow-prompt-box .ProseMirror". A reload does not bring a docked Tool back. A Tool opened in a
     project gets a left-menu entry (More options -> `Remove`, which asks "This will clear your saved data and reset all
     settings" -> `Reset`); localStorage keys flow-opened-applet-ids (per project) and flow-docked-applet-ids.
  5. FLOW_MCP_TAB=<part of an address> pins a test copy to its own tab, so tests never touch the shared Flow window
     (getFlowPage otherwise takes the FIRST Flow tab, which is the user's).
- NO TABS LEFT (2026-12-07): when the Flow Chrome's last tab is closed, Chrome keeps running windowless and every new
  connectOverCDP fails with "Browser context management is not supported" (Browser.setDownloadBehavior). getBrowser now
  opens a Flow tab with PUT <cdp>/json/new?<flow url> and connects again; the same call by hand brought the window back.
  Trashing test images: a collection's tile menu offers "Move all contents to trash", which also DELETES the collection
  for good ("This action cannot be undone"); trash the images one by one from inside the collection instead.
- NANO BANANA 3 (mapped live 2026-12-08 in a separate tab, 0 credits). The composer's model menu now reads
  "🍌 Nano Banana Pro Leaving Dec 22", "🍌 Nano Banana 2 Lite", "🍌 Nano Banana 2.1", "🍌 Nano Banana 3"; newestNanoBanana
  picks 3 with no code change. Nano Banana 3: 0 credits at x1-x4, all 14 shapes, and its model menu STAYS with the new
  shapes (on 2.1 a new shape hides the menu; on Pro/2 Lite it switches to 2.1). It adds radios "1k" / "2k" (2k by
  default; not driven) and the Thinking level. applySettings now picks the model BEFORE the shape, or a 2.1 project
  asked for 21:9 would lose the model menu and stay on 2.1. Verified: composer set to 2.1, a 21:9 job with no model
  -> switched to 3 and saved 3061x1312 (2.1 gave 1584x672).
  AGENT MODEL WAS NEVER SWITCHED: the agent's "Model" radios are bare <input>s named by their <label>, so
  pickAgentImageModel read empty names and silently left the agent on its old model; a click on the input itself also
  times out. It now reads names from the group's ariaSnapshot and clicks the label text, model before shape. Verified:
  agent set to 2.1, a 4:5 batch -> agent switched to 3, images 1817x2272 (2.1 gave 928x1152), 3 of 3 in order.
  The user's Flow tab disappeared during testing on 2026-12-07 AND 2026-12-08 (no MCP code closes tabs); both times
  it was reopened on Flow's home page with PUT <cdp>/json/new.
