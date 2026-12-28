# Changelog

All notable changes to `dsh-ai4scholar` are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [SemVer](https://semver.org/) (0.x: minor bumps may change tool schemas).

## [Unreleased]

## [0.8.12] - 2026-12-28

- Explain account connection failures without implying that Ai4Scholar itself requires a proxy. If the current network relies on a macOS system proxy, the UI points users to the DeepSeek Harness HTTP_PROXY and HTTPS_PROXY environment or TUN mode.
- Normalize browser-side transport failures and preserve the same guidance after startup retries.
- Automated validation passed with 41 test files, 378 passed and 8 skipped. The local DeepSeek Harness Desktop was restarted and the account settings page restored the shared account and balance without submitting paid work.


## [0.8.11] - 2026-12-28

- Keep the shared account panel in a recovery state while Harness Desktop restarts, retrying the Host before showing a false signed-out state.

## [0.8.10] - 2026-12-21

- Let Escape close the research assistant from its toolbar button or the assistant itself, restoring keyboard focus.
- Keep the search pane aligned when switching layouts. Bring filters into view on short screens, offer a free arXiv shortcut when signed out, and explain arXiv connection failures in the current language.
- Tested on Harness Desktop 0.3.0-rc.4. The live arXiv connection failed during the retest. We checked the error message live and replayed ten previously retrieved titles locally to verify the results layout. No paid searches were submitted.

## [0.8.9] - 2026-12-15

- Measure visible low-credit header reminders and their Buy and Redeem clicks. Return visits refresh the active balance without retrying tasks. Reporting failures do not block navigation.
- The official host sends only a random notice ID, plugin source and event type in the request body. The service identifies the account using the existing credit API credential. No balance, key, voucher or research data is stored in reminder events.
- Checked the plugin with local test accounts and real local balance and redemption services. The host transport and paid task responses were simulated. No live payments or paid API calls were made.

## [0.8.8] - 2026-12-15

### Changed

- Show a low-credit reminder below 10 credits, with links to pricing and redemption. Refresh the active balance after searches that report credit usage and when returning from these header links. No automatic resubmission of paid work.
- Tested with simulated balances and local results. No paid tasks or purchases were submitted. Two optional legacy DSH Desktop credential checks require the old application and were skipped.

## [0.8.7] - 2026-12-15

### Changed

- Show credit balances with two decimal places. Purchase links open the public pricing page and retain the plugin source. Redemption and billing are unchanged.
- Verified the balance display with simulated data and opened the public pricing page without signing in. No purchases or paid API calls were made.

## [0.8.6] - 2026-12-15

### Added

- Show available credits and a purchase link in the workspace header. Open purchase, redemption and the WeChat community from account settings, and offer purchase or redemption on insufficient credits.

- Clear the old balance when a manual API key is replaced in another view. Existing device login and manual keys remain supported.
- Tested the account menus, insufficient-credit actions and current Harness UI with synthetic responses. The built login module also completed a local authorization and return to the workspace. No real purchases or group joins were made.

## [0.8.5] - 2026-12-14

### Fixed
- Keep hidden research assistant controls and the background of the Zotero detail view out of keyboard navigation on React 19. Retain React 18 support.
- Wait for the local Zotero connection before checking a paper for duplicates. Show a connection hint when Zotero is offline and keep research sets available.
- Accept Harness 0.3 release candidates in the package peer ranges. Exercise both the older and current connection, page and tool registries in compatibility checks.

### Source
- The npm package includes the matching TypeScript sources, build configuration and dependency lockfile. See [SOURCE.md](SOURCE.md) for rebuild instructions.

### Validation and limits
- Verified the workbench, assistant visibility, shared test credentials and saved settings in Harness Web 0.3.0-rc.1 and 0.3.0-rc.2. A free arXiv query returned live results. No paid calls or website sign-in were tested. Local Zotero was offline.

## [0.8.4] - 2026-12-10

### Added
- Add Nano Banana 3 (`banana3`, Google `gemini-nano-banana-3`) to `sci_draw` and the drawing-model setting. It supports 1K/2K/4K and `thinking_level` `minimal`/`medium`/`high`; the AI4Scholar API defaults it to `medium`. AI4Scholar charges 6 credits per image at every supported resolution, the same as Nano Banana 2.1.

### Validation and limits
- Type-checking, the full build and 362 tests pass with the published-host compatibility root (2 skipped). The tests check the new schema entry, the forwarded model, resolution, thinking level and aspect ratio, and that a saved 4K preference is kept.
- These plugin tests use a mocked API. The AI4Scholar model itself was tested separately on 2026-12-09 with real paid requests through the provider channel (1K and 4K generation, reference editing, transparent PNG output). No paid request was made through this plugin.
- Region masks, transparent-background controls, layered SVG and 8K upscaling are new Nano Banana 3 features that AI4Scholar does not expose yet.

## [0.8.3] - 2026-12-07

### Fixed
- Start Zotero as a detached process and never stop it afterwards. 0.8.2 ran the launcher with a 10-second timeout, which on Linux could end Zotero itself when the opener waited for the app.
- Launch the Zotero app directly when no paper is selected (`open -a Zotero` on macOS, the `zotero` command on Linux) instead of the bare `zotero://select/library`, which Zotero does not treat as a valid selection. Fall back to the other command when the first is unavailable, for example on Linux installs without a registered `zotero://` handler. Windows keeps the registered protocol through `rundll32`.

### Documentation
- Describe the local Zotero library in both READMEs and the in-app detail page: a dedicated "Connect your local Zotero library" section with the one-time setup (Zotero 7+, "Allow other applications on this computer to communicate with Zotero"), what the panel can do, the connection notice with **Open Zotero**, and how writes are authorized. Add Zotero and research sets to the feature table and the costs table.
- Replace the API-key-first install step with the header **Sign in** entry, keeping the API key as an alternative.
- Correct the plugin list description from 43 to 47 tools and mention the Zotero library there and in the npm description; add the `zotero` keyword.

### Validation and limits
- Type-checking, the full build and 362 tests pass with the published-host compatibility root (2 skipped). Tests cover the commands per platform, fallback after a missing command or failed exit, a still-running launcher kept alive, and the error when every command fails.
- On macOS with Zotero running, both the app launch and an item selection returned in about 0.1 seconds. Starting Zotero from closed was verified in 0.8.2 and not repeated. The Windows and Linux commands were checked by unit tests only.

## [0.8.2] - 2026-12-07

### Added
- Put the Ai4Scholar login in the workbench header next to the reading theme button. Signed out it reads **Sign in** (or **Sign in again** after expiry) and starts the login directly, showing the code to match and the authorization link in a small popover. Signed in it shows the account initial; the popover lists the email and credits with refresh, switch account, manage devices and sign out. Every state links to the full account settings and API key. Hosts that cannot store logins keep the entry hidden.

### Fixed
- Explain why Zotero is unreachable instead of showing "Zotero unavailable" with a raw `fetch failed` or HTTP 403 message. The library now tells apart Zotero not running, Zotero 7+ with "Allow other applications on this computer to communicate with Zotero" turned off (with the exact setting path), and a Zotero version without the local API.
- Add **Open Zotero** and **Reconnect** to that notice. Open Zotero starts Zotero through the operating system, and the library connects by itself once Zotero answers: it checks the local port every 4 seconds while the panel is visible and when the window regains focus.
- Make **Open in Zotero** in paper details work in DSH Desktop. Desktop only opens http(s) links from plugin pages, so `zotero://` links were silently ignored; the host now hands the fixed `zotero://select` URL to the operating system (`open` on macOS, `rundll32` on Windows, `xdg-open` on Linux) without a shell.
- Stop requesting collections and items while Zotero is unreachable, so the notice shows one reason instead of repeated network errors.

### Validation and limits
- Type-checking, the full build and 361 tests pass with the published-host compatibility root (2 skipped). New tests cover the three disconnection reasons, the early stop, the reconnect probe, the launch command, item-key validation and the header account menu in each login state.
- In the real DSH Desktop with Zotero closed: the notice reads "没有检测到 Zotero…", **打开 Zotero** launched Zotero 10.0.9, and the library connected by itself about 10 seconds later with 2,182 papers. **在 Zotero 中打开** selected the paper in Zotero. With an expired login the header read **重新登录**; clicking it showed the code, and after authorizing on the website the header switched to the account initial with credits in the popover. The "local API turned off" message was checked with mocked responses only, and the Windows and Linux launch commands were not run on those systems.

## [0.8.1] - 2026-12-06

### Changed
- Show the Ai4 badge in the DSH sidebar instead of a search glyph, matching the Fulltext and PlotFig icons. The lettering is larger in the tile, and a faint edge keeps the dark tile visible in dark themes.
- Compact library rows to two lines: the title with Reading/Read and PDF marks, then year, item type, publication and the full author list. Remove the column header and the separate tag and Unread labels, and move the reading-status filter into the library header row. About twice as many papers fit in the same height.

### Validation and limits
- Type-checking, the full build and 351 tests pass with the published-host compatibility root (2 skipped). Rows and the sidebar icon were checked in local previews with fictional data in light/dark themes at 440px and 1000px, with no horizontal overflow, then in the real Desktop with the packed build and the real Zotero library (2,182 papers).

## [0.8.0] - 2026-12-06

This release adds the Zotero library workspace, research sets, reading status, local Zotero tools and the shared website login across Ai4Scholar, PlotFig and Fulltext.

- Include the DSH host's operating system in new device authorizations and omit placeholder hostnames such as `bogon` and `localhost`.
- Share the Ai4Scholar website login across Ai4Scholar, PlotFig and Fulltext. Each plugin can sign in independently; account switching, renewal and sign-out propagate across the suite. API Keys remain available in advanced settings.

### Changed
- Show the reading theme selector as an icon-only button with the current theme in its tooltip and accessible name.
- Refine research sets into compact, localized material lists with one paper title, grouped bibliography, a three-line content preview, expandable complete text and short DOI/source links. Move set creation into the sidebar and label the handoff **Add to conversation draft**; preserve saved evidence and the full draft content.
- Compact paper details by moving collection/tag previews beneath the bibliographic heading and attachments into an expandable entry near reading actions. Keep editing and all attachments available on demand; use compact DOI/source links instead of repeating venue/year in a separate information section.
- Open validated Zotero PDF attachments in the conversation's native DSH file tabs while retaining the library selection, search and collection state. Keep an inline fallback when native file opening is unavailable. Separate annotations and indexed text into the **Excerpts** view.
- Open paper details in a centered, pane-scoped dialog at every width, with a full abstract, fixed close control and independently scrolling content. Keep the library layout and scroll position underneath; Escape, backdrop clicks and the close button restore row focus. Combine navigation and connection status in one header; put Read PDF, paper questions and citation copying below the title and keep tag/collection/note editing behind disclosures.
- Request Zotero write access on the first write instead of through a permanent **Authorize writes** button. Keys granted with Zotero's **Always Allow** are kept per Zotero server in DSH's credential store and restored after restarts; one-time keys stay in memory. A key Zotero rejects with 401 is removed and the write asks once more. Workbench settings show the remembered grant and can forget it, and a denial in Zotero reports a readable message.
- Remove the AI4Scholar Assistant tab and header button from conversations, where the native composer already takes questions and the tab had no paper context. Paper details in the conversation's Literature panel now offer **Ask about this paper** questions (key findings, limitations, related work) that add the question, Zotero item key, metadata and abstract to the conversation draft. The workbench assistant is unchanged.
- Adapt the conversation's Literature panel to narrow canvases: remove redundant heading space, show collections on demand, let the detail dialog approach full width and add a reader empty-state return action. Share reading themes across mounted workbench and conversation panels while preserving drafts.
- Refine Zotero browsing with searchable collections, preserved ancestor context, expand/collapse-all controls, collection breadcrumbs and scoped search clearing. Align paper titles/authors, years, publications and PDF badges in compact rows, adapt to narrow panes, and show the current page's item range.
- Replace the green Discover default with a neutral palette and add a compact Reading Theme picker: Neutral, Warm Paper, Mist Blue and Dusk Violet. Remember the choice locally across the workbench, library, research sets and assistant; each palette follows the host's light/dark mode.
- Refine Discover with a single search heading, separately calibrated light/dark surfaces, compact document rows, folder-shaped research-set cards and shorter empty states. Keep recent activity tied to real papers, searches and saved evidence. Start the research assistant collapsed and remember the user's choice locally.
- Default the library to collections and papers, opening details only after an explicit selection. Widen and align the collection tree and add independent expand/collapse controls. Closing details restores row focus and cancels pending detail responses.
- Simplify workspace copy in Chinese and English: remove repeated introductions and example labels, shorten empty states and assistant actions, and show context only when material is available. Label the assistant action as adding to a draft, with the detailed handoff hint on hover.
- Animate research-assistant opening and closing with a 450ms eased slide and a short fade, letting the main workspace resize alongside it. Preserve drafts, remove collapsed controls from keyboard/accessibility navigation, and respect reduced-motion preferences.
- Align the workbench with the supplied Media Desk references: top-aligned segmented navigation, a full-height assistant column with a bottom composer, and library/research-set work areas directly below the toolbar. Respect the host's horizontal window-control clearance without adding redundant top padding.
- Use a consistent 13–14px reading scale, 12px supporting text, compact library rows, subtle card borders, and theme-aware neutral surfaces. Preserve keyboard focus when closing the assistant and avoid shortcut submission during IME composition.
- Reorganize the workbench around Discover, My Library and Research Sets, with an inline reader and a collapsible contextual assistant. Keep search state and assistant drafts when switching tabs or collapsing the assistant.
- Consolidate source selection, search and examples in one card; show recent searches, explicitly opened library items (this session), and saved evidence sets in an overview backed by real activity. Move update checking into Settings.

### Fixed
- Explain an expired Ai4Scholar website login instead of showing the bare `LOGIN_EXPIRED` code. Workbench searches report a localized message with an **Account settings** button, and tool calls tell the model to ask the user to sign in again. An expired login still never falls back to a manual API Key.
- Require Harness SDK versions that support account grants so a clean npm installation can load the plugin.
- Move keyboard focus into conversation paper details and restore the original row on Escape; return focus to the collection control after choosing or closing a collection view.
- Avoid the experimental `ctx.root` property when locating the shared account host, preventing startup failures on Harness builds that guard that property.
- Keep workbench toolbar and popover layers below the host's window controls so the collapsed left sidebar can be reopened.
- Preserve rich-note structure, citation payloads and annotation links when editing Zotero notes; escape plain text when creating a note.
- Use attachment metadata from the Zotero item listing instead of issuing a child request for every row. Continue capped collection listings and report partial detail reads.
- Register account login under the host's authenticated `/api/` channel so the desktop host accepts the route and sign-in can start.
- Open the conversation before revealing Literature or Assistant from the global workbench, and show a hint when no conversation is available.
- Keep literature details and note/tag controls accessible in narrow sidebars.
- Preserve Zotero's top-level pagination and counts by avoiding a redundant negative item-type filter that re-includes child attachments and notes in the local API.
- Read Zotero's local `file:` PDF redirects for stored and linked attachments, validating attachment metadata and PDF bytes. Missing files and PDFs larger than 100 MB return a readable error.
- Consume single-use write grants after one request, refresh authorization after writes and conflicts, and reject HTTP 200 batch responses that report a failed creation.

### Added
- Add manual Unread / Reading / Read states to local paper rows, detail controls and full-scope filters. Persist confirmed changes as Zotero `/unread`, `/reading` or `/read` tags while preserving unrelated tags. No status tags defaults to Unread; opening a PDF never marks it read. Filter the scoped top-level feed before pagination because local tag exclusions can incorrectly include child items. Automatic PDF percentages remain unimplemented.
- Add four read-only local tools: `ai4s_zotero_browse`, `ai4s_zotero_search`, `ai4s_zotero_get_items` and `ai4s_zotero_read`. Browse collections, search metadata, read batches and retrieve bounded indexed text or lexical evidence without an AI4Scholar account. Keep annotation excerpts separate from user comments and preserve real source keys/page labels.
- Save paper search results to Zotero or a selected collection, with duplicate checks before authorization and again before a serialized commit. Existing papers open directly; uncertain/failed checks block new writes. Saves currently include metadata and PDF/source links, not downloaded attachments.
- Add external paper results to the active research set while preserving source identifiers, DOI, URL and available abstract.
- Add browser-based Ai4Scholar account login, host-owned grant storage, serialized token refresh, account/credit display, sign-out and website device revocation. Keep manual API keys under advanced settings.
- Add a right-side research assistant with contextual prompts, quick suggestions, native conversation draft handoff and visible DSH default-model status. Suggestions never submit automatically.
- Add a standalone Literature workspace in the workbench and conversation header. It connects directly to Zotero's loopback Local API, keeps the library panel session-scoped, and leaves the conversation literature trail as the provenance surface.
- Extend the Literature workspace with an embedded reader, per-PDF annotations and extracted text, session-scoped research sets, and direct evidence handoff to the native assistant draft.
- Add explicit Zotero Local API authorization and version-guarded library writes for notes, tags, collection membership, and collections. Writes remain user-triggered and require confirmation in the panel.
- Add offline route and research-set tests covering Zotero response normalization, write headers, full-text/annotation loading, and evidence prompt construction. No live Zotero Desktop write was run in CI.

### Validation and limits
- Release check on December 6: type-checking, the full build and 351 tests pass with the published-host compatibility root (`DSH_COMPAT_ROOT`); 2 tests skip because the desktop credential contract test still looks for `/Applications/DSH Desktop.app`. Without the compatibility root, 8 host tests skip.
- Real DSH Desktop (0.2.2-rc.5) with Zotero 10.0.9, on a dedicated test collection: create, edit and delete notes; edit tags and collection membership; reject a stale-version write with a refresh message; Zotero's Deny, Allow and Always Allow choices; recovery after the grant is revoked in Zotero (401). Search a paper already in Zotero and see **Already in library**; save a new Semantic Scholar result into a chosen collection with DOI, authors, venue and year, then see it recognized on a new search. All test changes were reverted afterwards. Live searches cost 2 credits in total.
- Verify the expired-login message, the **Account settings** button and re-login in the real Desktop.
- Package contents were checked, and an isolated npm installation replaced 0.7.1 with the packed build. An upgrade of an existing Desktop registry installation, including restart with saved login and research sets, was not exercised.
- For the December 3 detail-dialog follow-up, pass type-checking, the full build and 333 tests (8 skipped). A default-concurrency runtime smoke test timed out once; its isolated rerun and the full suite with two workers passed without changing assertions or timeouts. Check light/dark, Chinese/English, narrow layouts, keyboard navigation and backdrop dismissal in a sample browser preview. In the running Desktop, verify the centered dialog for a real paper, Escape focus restoration, a rendered native PDF tab and preserved details on return, without restarting the active task. See [the validation record](docs/library-panel-2026-12-02.md).
- For the December 2 panel update, pass type-checking, the full build and 331 tests (8 existing compatibility checks skipped). Validate native file addressing, attachment-file checks, failed/cancelled opens, retained library state and responsive navigation with mocked tests. Inspect Chinese/English, dark/light and 320–1180px previews using the actual components. On December 3, restart the idle Desktop and verify two real Zotero PDFs in separate native file tabs, rendered PDF content, and preserved paper selection/search on return to the library; see [the validation record](docs/library-panel-2026-12-02.md). No release or live library write was performed.
- For the conversation-panel refinement, pass type-checking, the client build and 32 targeted tests. Check 560px light and 320px dark sample panels, then verify collection navigation, detail focus restoration, PDF rendering and assistant layout in the real local DSH conversation. This remains local and unpublished.
- For the library browsing refinement, pass type-checking, the client build and 21 targeted tests; verify category filtering, scoped search, clearing, pagination and details in the real local DSH library. Check light/dark sample previews and a 420px English layout. Reload the final client locally without publishing or writing to the real library.
- Build and type-check the local plugin; run 302 passing tests with 8 skipped. Validate import authorization, duplicate handling, failed/uncertain saves and note preservation with mocked APIs, plus the import controls in an isolated light/dark browser preview.
- Read the real local Zotero library: 238 collections and 2,439 papers; fetch a 40-item page in one listing request and verify batch reads, indexed text, evidence and duplicate recognition. This check performs no library writes.
- The desktop installation used for these checks points to this source directory. The new local Zotero tools were not invoked by a live model.
- Known limits: saving a paper stores metadata and links, not a downloaded PDF; reading percentages are not tracked; research sets are stored per conversation in the browser's local storage.

## [0.7.1] - 2026-11-24

### Changed
- Make the API key entry a prominent “Get API key” button across settings, the workspace and the legacy card, following PlotFig. Add a sign-in/create-key tooltip in English and Chinese while keeping the credit offer and referral link.

### Documentation
- Rework both READMEs around the current sidebar workspace and chat workflows, with Desktop-first installation and clearer source, billing and full-text boundaries.
- Replace the old README logo with the current Ai4 mark and refresh screenshots of the Harness workspace/settings and public website; use explicitly labeled demonstration values for the account/command card.
- Remove retired drawing operations from the command descriptions, refresh the native Chinese plugin guide, and declare current marketplace screenshots.

### Validation and limits
- Check the key-entry layout with mocked settings in English/Chinese, light/dark themes, and narrow windows. No new live paid API request was made for this interface change.

## [0.7.0] - 2026-11-23

### Licensing change

- Change the public license for AI4Scholar-authored code to **AGPL-3.0-only**, with separate written commercial licensing available through [literaf@proton.me](mailto:literaf@proton.me). Commercial use that complies with AGPL remains permitted.
- Preserve all existing MIT grants for **0.6.6 and earlier releases**. Third-party licenses and separately identified asset terms remain applicable.
- Include licensing guidance, the historical MIT notice, third-party notices and version-specific Corresponding Source instructions in the npm package.
- Use a new minor version to make this license transition explicit. Plugin features, API billing and runtime behavior are unchanged.
- Update the native-page test parser to accept the current Harness bundle’s string quote styles; plugin runtime code is unchanged.

## [0.6.6] - 2026-11-16

### Added
- Add Seedream 5.5 (`seedream55`) to `sci_draw`, the plugin's configuration schema, and the English/Chinese figure-model settings. Generate, edit, restyle and compose through the existing AI4Scholar API with up to 10 reference images.

### Fixed
- Keep configured and inherited drawing resolutions within each model's supported sizes. Switching from 4K to Seedream selects 2K and disables 4K in settings; an explicit unsupported Seedream resolution, quality, thinking level or reference count is rejected before an API request.

### Validation and known limitations
- Automated checks cover model discovery, request payloads, reference-image forwarding, size defaults, rejected options, credit/result rendering and settings persistence using mocked APIs. No new paid image-generation test was run for this release; upstream generation availability is not established by these tests.

## [0.6.5] - 2026-11-13

### Fixed
- `search_papers` now keeps each platform's configured page size when the user asks for a number of pages. Before, a request such as "5 pages from each source" made the model pass one shared count of 10, so Semantic Scholar set to 50 still returned 10 per page. The parameter description now says to omit the count unless the user names a number of results, and `/ai4s-search` guidance says the same.
- The continuation hint after a merged search names each platform's own `max_results` (for example `search_semantic(offset=50, max_results=50)`; Google Scholar stays at 10). The result also reports the page size used per platform as `perSource[].pageSize`.

## [0.6.4] - 2026-11-13

### Changed
- Tag ai4scholar.net links for getting a key and topping up with `?src=dsh_ai4scholar` instead of `?src=dsh`, so website analytics can separate this plugin from other dsh sources. The insufficient-credits error text is unchanged.

## [0.6.3] - 2026-11-10

### Changed
- Extend `sci_draw` and its model settings to all eight website image models, including GPT Image 2.6 Flare/Sunburst and Nano Banana 2.1/2 Lite.
- Forward independent GPT `quality` and Gemini `thinking_level` parameters. Existing GPT Image 2 calls that omit quality keep their previous routing and pricing; higher quality and resolution can cost more.
- Limit Nano Banana and Nano Banana 2 Lite settings to their supported 1K resolution. Explicit API combinations remain validated by the website before charging.
- Remove the retired `critic` and `iterate` actions from tool discovery. Use normal conversation for discussion and `edit` for changes to an existing image.

### Validation and known limitations
- Model-specific payloads, legacy defaults, reference images, authentication, cancellation and credit receipts are covered by offline tests. This release does not claim paid validation of every model, resolution or quality combination.
- The website's earlier supplier tests observed a timeout for GPT Image 2.6 Sunburst at max quality. This package update does not remove that upstream limitation.

## [0.6.2] - 2026-11-09

### Added
- An opt-in **Show the command card after replies** switch shared by the workbench, plugin detail, and Settings. It shows the existing command menu below the latest completed reply and hides it when a new turn starts. Command buttons prepare a draft without sending it or replacing an existing draft. The card uses recorded turn credits and local command metadata; displaying it makes no AI4Scholar or model request.

### Compatibility
- Automatic command cards require the host's session-scoped `conversation.chat.turnTail` extension and authenticated plugin Fetch channel. Older hosts retain the manual `/ai4s` and `/ai4scholar` cards.

### Documentation
- Clarify that small UI enhancements and settings switches normally use a patch release, and direct current Desktop users to its native plugin manager for updates.

## [0.6.1] - 2026-11-09

### Changed
- Use a monochrome search icon for the Ai4Scholar sidebar entry, matching the other navigation icons in light and dark themes.

## [0.6.0] - 2026-11-09

### Added
- A workbench **Check for updates** button beside Settings, showing the installed version and latest stable npm release, with release notes and a plugin-management shortcut. Checks are read-only, support local prerelease builds, and do not suggest downgrading a newer build.
- An Ai4Scholar sidebar workbench with a search start page, source-specific filters, paginated results, and a paper/detail split view. It reuses the existing search tools and shared API key/settings; the Settings and plugin-detail entrances remain available.
- Direct searches for Semantic Scholar, full-text excerpts, Google Scholar, PubMed, patents, Chinese literature, and preprints. Search results and recent queries stay in memory during the session; previously loaded pages do not trigger another paid request.
- An authenticated owner-only workbench API. Hosts without this channel retain their existing tools and settings.

### Changed
- Refined the workbench using the website's search layouts: a compact search toolbar, staged filter and history popovers, denser result rows, independently scrolling panes, and resizable/collapsible paper details. Narrow windows use a result-to-detail flow that preserves the list position.

### Fixed
- Preserve search text entered while the workbench's initial source settings are still loading.
- Wait for shared search defaults to refresh when returning from Settings, so an immediate search cannot use the old result count.
- Corrected the workbench sidebar name to `Ai4Scholar` and replaced the generic search icon with the bundled brand logo.
- Enlarged the sidebar's Ai4 wordmark and removed its black tile; the lettering follows the theme, with a darker green accent in light mode for better contrast.

### Documentation
- Added a repository release policy and agent instructions covering version bumps, prerelease packages, release notes, and publication verification. Linked the policy from both READMEs and included it in future packages.

### Compatibility and known limitations
- Workbench searches and update checks require the host's authenticated plugin Fetch channel; validated on Harness 0.2.2-rc.1. Older hosts retain the existing tools and settings entrances.
- Google Scholar author lookup can still return no candidates; the author command defaults to Semantic Scholar.
- Workbench details show metadata and the available abstract, excerpt, or patent summary; they do not fetch the full paper. bioRxiv/medRxiv browse by category and recent days.
- Update checks query the latest stable npm release. Installation remains in the host's plugin manager; local test packages may need to be replaced with a registry installation.

## [0.5.2] - 2026-11-08

### Changed
- The `/ai4s-author` default example and documentation examples now use Semantic Scholar and confirm author identity before retrieving a profile or publications. No separate Google Scholar author command is added.

### Known limitations
- Google Scholar author search may return no candidates. Use `/ai4s-author` with its default Semantic Scholar source; no dedicated Google Scholar author slash command is provided.

## [0.5.1] - 2026-11-08

### Fixed
- Convert plain arXiv keywords to explicit `all:` terms joined with `AND`, while preserving quoted phrases and native advanced queries. Date filters now wrap the normalized query. Real multi-word searches previously returned an overly broad result set.

## [0.5.0] - 2026-11-08

### Added
- Seven direct commands: `/ai4s-snippets`, `/ai4s-references`, `/ai4s-citations`, `/ai4s-read`, `/ai4s-pdf`, `/ai4s-related`, and `/ai4s-export`. The menu now has 20 research entries in five rows on wide screens, plus the account-status command; the 43 underlying tools are unchanged.
- Primary-capability checks hide an operation when only its lookup helpers are enabled. Execution guards distinguish snippets from ordinary search, outgoing references from incoming citations, full-text reading from PDF links, and export from prose citation insertion.

### Changed
- Paper result buttons now prepare the specific operation command with the selected paper's exact identifiers. Existing saved `/ai4s-paper` prompts remain supported; PDF URLs still open directly and drafts are never sent automatically.

### Fixed
- Snippet results expose a graph-ready `CorpusId:` identifier in both structured output and model-visible text, preventing follow-up graph queries from confusing numeric corpus IDs with paper IDs.

## [0.4.5] - 2026-11-08

### Changed
- Command help uses four columns on wide conversation panels, two on medium panels, and one on narrow panels, reducing the expanded menu from seven rows to four on desktop.

## [0.4.4] - 2026-11-08

### Changed
- Aligned logo, brand, balance, spending, and key status on a shared center line with consistent header line heights.
- Command help now uses two columns, with each command name above its purpose. Narrow cards switch to one column.

## [0.4.3] - 2026-11-08

### Changed
- Combined account branding, balance, spending, and key status into one desktop row. Added the existing Ai4 logo and corrected visible client branding to “Ai4Scholar”; narrower cards wrap the account metrics below the brand.

## [0.4.2] - 2026-11-08

### Changed
- Account status now follows the conversation width, with smaller balance typography, inline spending metrics, and a single compact utility row. Reduced spacing and surface contrast; narrow containers wrap without truncating values or hiding help.

## [0.4.1] - 2026-11-08

### Changed
- Compact account card with a prominent balance, session/key spending, readable search defaults, and collapsed command help. Removed obsolete membership and duplicate permanent-credit display; legacy API fields remain compatible.

### Fixed
- Billed empty Google Scholar author responses now update the session ledger before reporting the missing profile. Disabling credit display no longer disables session accounting.

## [0.4.0] - 2026-11-08

### Added
- Four native tools: Google Patents search, Google Scholar author search, author profiles/articles, and reference-format exports. Default tool count is now 43. Patents have an independent `googlePatents` feature toggle and remain outside unified paper search.
- Fourteen main slash commands: `/ai4s` for status/help and thirteen `/ai4s-*` research entries. Users describe criteria in natural language; research commands queue a normal model turn, retain attachments for drawing, and preserve tool results for follow-ups. Empty commands show examples without searching. Disabled capabilities are absent from discovery; `/ai4scholar` remains compatible.
- Source checks at tool execution for source-specific commands, activated only when the queued request enters a model step and released for ordinary follow-ups or idle agents. Invocation IDs prevent duplicate queueing.
- Replayable paper, author and patent result cards on current Harness, with applicable actions, exact identifiers and credit totals. Follow-up buttons fill an editable composer draft without overwriting existing text; PDF/source links open directly. Older hosts retain readable standard results.
- `/ai4s` and `/ai4scholar` report default search sources, per-source counts and available command help alongside key status and credits.

### Changed
- Google Scholar retains native paper, cited-by and version IDs as strings and supports review/language/date-sort/cites/cluster filters. Author profiles keep their source-specific identity and available article list; missing metrics and identifiers are not invented.
- Guides and plugin-page examples use natural-language requests after the slash command. Citation formats for a known paper are distinct from adding references to prose.

### Fixed
- Semantic Scholar bulk search now returns the unshown rows of the current API page before advancing upstream. Conversation/query-scoped cursors expire after 15 minutes, can be replayed without a new charge, and are included in the model-facing result. The cache is bounded and is not a persistent paper library.

## [0.3.10] - 2026-11-07

### Added
- Saved-key row with a show/hide control and right-aligned configuration status. Explicit reveal uses the host’s authenticated owner-only channel, disables caching, and clears the displayed value on hide, window blur, page exit, or credential updates.
- `search_chinese` for Chinese-language journal articles, theses, and conference papers: metadata and available abstracts, year/type filters, sorting, and offset pagination (up to 100 records per request). The public source is `chinese`, also available in `search_papers` and the settings page, unchecked by default. Optional `chinese_query` lets a combined search use Chinese keywords alongside the main query. Result cursors are preserved per source.
- Persistent API-key configuration status beneath the input, including an explicit unsaved-key state. Pagination and per-request billing are now explained for every source.
- Settings on the plugin page, below the API key. **Search**: the platforms `search_papers` queries by default (any mix of Semantic Scholar, PubMed, arXiv, Google Scholar, and Chinese literature) and a result count for each, up to what that platform serves per search (Semantic Scholar, PubMed, arXiv, Chinese literature 100; Google Scholar 10 — one billed page per call). **Results**: abstract length, full-text slice length, and the credit line. **Citations and figures**: `auto_cite` reference style and whether to leave out preprints, `sci_draw` model and resolution. Saving writes them into the profile's `cordis.patch.yml` through the Host's configuration forms (DeepSeek Harness 0.2.1 and later), and the plugin reloads so tool descriptions and the prompt quote the new values. **Restore defaults** removes the overrides. On older hosts the section explains which file to edit.
- Config fields `searchSources`, `resultsPerSource`, `citeStyle`, `citeExcludePreprints`, `drawModel`, and `drawImageSize`; `readMaxChars` is now editable on the page too. A per-platform count is also that platform's default for its own search tool (`search_semantic`, `search_pubmed`, `search_arxiv`, `search_google_scholar`). The model can still pass its own values for one call.
- `searchSources` (default `[semantic-scholar]`). With several platforms selected, the `search_papers` description and the prompt guidance tell the model to search them together instead of steering it back to one.

- Localized package title and description (`locale/en.json`, `locale/zh.json`), so the plugin list and the plugin page show Chinese text in the Chinese UI.

### Changed
- Clarified the API-key heading and the Ai4Scholar link, with a short invitation to claim 100 credits on the official site.
- Simplified settings copy: one persistent key status, compact pricing notes, and expandable search details for pagination and billing. Removed repeated helper text across the settings page.
- `search_google_scholar` now returns one page of up to 10 results per call (one credit) and reports `nextOffset`; it takes an `offset` parameter so the model pages for more on request, rather than the tool fanning out across pages on its own. This makes its per-call cap consistent with the other platforms (each "max N" is what one billed request returns). A 503 `UPSTREAM_UNAVAILABLE` response (not billed) carries a warning: it can mean an empty page or a temporary upstream outage. Configured counts and explicit `max_results` both apply to the request; pagination keeps that page size and rejects misaligned offsets. `PLATFORM_CAP['google-scholar']` is now 10.
- Redesigned the plugin page to match the host's own settings pages: an API key group (persistent status, one row with the input and its buttons, the balance below) and a search group (platform tiles with their cost, number fields with units, a switch for the credit line), each in one bordered panel.
- `maxResultsCap` now defaults to 100, so Semantic Scholar, PubMed, and arXiv searches can return up to 100 results per call; each platform still applies its own maximum.
- `defaultMaxResults`, `abstractMaxChars`, and `readMaxChars` must now be whole numbers; the schema rejects fractions.

### Fixed
- Chinese document identifiers participate in de-duplication. Short Chinese titles require matching year and first author; title matches cannot merge conflicting DOIs. Records without public links render without fabricated article URLs.
- Preserve untouched per-platform counts when another settings surface updates them while a draft is open.
- DOI downloads and full-text reads try the publisher's `citation_pdf_url` metadata before URL templates, including relative links and directory-shaped Copernicus article pages (issue #1). Failures distinguish missing PDF links from failed requests and include the attempted URLs and HTTP statuses.
- Keep client slot/store types and JSON metadata compatible with Harness 0.2.2 while retaining the older host UI. Update the credentials contract probe and runtime smoke composition for its generated endpoints and separate native executor.

## [0.3.9] - 2026-11-04

### Changed
- `search_papers` now searches only Semantic Scholar by default, avoiding an automatic PubMed charge on every topic search. Explicit `sources` still supports single-platform selection and cross-platform merging; when Semantic Scholar is disabled, the default remains one enabled platform.
- Tool descriptions and model guidance now favor one relevant source, suggest PubMed alone for biomedical or clinical topics, and reserve multiple sources for explicit coverage requests or insufficient results. Guidance also avoids repeating a query on platforms already searched.

## [0.3.8] - 2026-10-21

### Fixed
- Restore API-key configuration after newer Harness versions removed `settings.plugin.item`: opening Plugins → Installed → dsh-ai4scholar now shows the key form directly, with an additional Settings → AI4Scholar entrance. The old card remains available on older hosts; every entrance shares the existing credentials controller and store.
- Skip the legacy settings namespace registration on hosts that no longer expose `settings.register`, so the plugin still loads.

### Added
- A configure entry for the bundle’s `ai4scholar` row, including key status, save/remove, and balance checks.

## [0.3.6] - 2026-09-01

### Fixed
- Reloading the plugin without restarting the host crashed it with `webserver: duplicate exact route "/ai4scholar/balance"`. The web server owns one route table and rejects a duplicate `(kind, path)`; `register()` hands back the disposer that removes the route, and that disposer was discarded. So a hot remount — dshmarket toggling the plugin, a settings change — built the new fiber while the dead one's route was still registered, and the new fiber died on arrival. The disposer now belongs to the fiber, so the route leaves with it.

## [0.3.5] - 2026-09-01

### Fixed
- Saving the API key in DSH Desktop still failed after 0.3.4, now with `保存失败: cannot get property "remote.credentials" without inject`. The alpha credentials service is present on that host; cordis simply refuses the read. `remote` is a cordis `Service` that registers its sub-domains as *flat* store entries under dotted names, so `ctx.remote.credentials` is not an ordinary property access — the traceable proxy rewrites it into a guarded `Reflect.get(ctx, "remote.credentials")`, which throws unless that exact name is in `inject`. The card now resolves the service with `ctx.get('remote.credentials')`, which reads the same store without the inject requirement and returns `undefined` (rather than throwing) on hosts that lack it. Declaring the dotted name in `inject` was rejected as the fix: cordis 4.0.x has no optional inject, so it would withhold `apply()` on every host without the service and the card would vanish silently instead of erroring.

### Changed
- The credentials adapter takes the alpha face already resolved (`remoteCredentials`) instead of taking `ctx.remote` and dotting into it, so no code path can reach the guard. The host-contract and bundle tests now exercise a real cordis `Context` and a `remote` that throws the guard message the way the desktop does; the previous plain-object fakes had no proxy, which is why 0.3.4 passed 85 tests and still broke every save. Reintroducing the dotted read now fails four tests.

## [0.3.4] - 2026-09-01

### Fixed
- Saving the API key in DSH Desktop failed with `保存失败: Cannot read properties of undefined (reading 'credentials')`, and the card reported `未配置` even with a key stored. DSH Desktop 2.0.4 bundles Harness 0.1.2-alpha.1, which removed `ConnectionHandle.api` and moved the credentials domain to `ctx.remote.credentials` — with positional arguments, a bare `{ok, value}` envelope, and `credentials/reference-updated` in place of `credentials/updated`. The card now resolves whichever face the host exposes, per call, so it works on both the hosted web app (≤0.1.1-rc.2, where `connection.api` still exists) and the desktop build. A host with neither face now says so on the card instead of raising a bare `TypeError`.

### Changed
- Built and tested against Harness 0.1.1-rc.2 (was 0.1.0-rc.6). `settings.plugin.item` is a keyed slot on that line, so `key` is now the declared field and the list pair (`id`/`order`) is the one passed through untyped — the registration sends the same fields as before, unchanged at runtime. `peerDependencies` still admit `>=0.1.0-rc.6`: rc.6 hosts remain supported, and the credentials adapter covers every line from rc.6 through 0.1.2-alpha.
- `@deepseek-ai/dsh-client-web-react` dropped from devDependencies. Nothing imports it, its own releases stop at 0.1.0-rc.7, and mixing that line with 0.1.1-rc.2 makes pnpm merge two prerelease peer ranges into `>=0.1.1 <0.2.0-0`, which no published version satisfies. It remains in the bundler's external module table, where no install is needed.

## [0.3.3] - 2026-08-18

### Fixed
- On DeepSeek Harness 0.1.0-rc.7 the web client failed to load with `keyed slot "settings.plugin.item" requires options.key`: rc.7 redeclared that slot keyed by settings namespace where earlier releases declared it as a list. The card now registers with both identity fields (`id` for ≤rc.6, `key` for rc.7), and the host half registers an `ai4scholar` settings namespace so rc.7's namespace-paired tab still dispatches the card. The API key continues to live in the credential store only.

## [0.3.2] - 2026-08-18

### Fixed
- Title de-duplication in `search_papers` now normalizes Unicode (NFKC, any script's letters and digits, sliced by code point). Previously Russian and Greek titles produced no title key at all — they could only ever dedup by DOI — accents were stripped from French and German titles, and the same paper arriving composed from one platform and decomposed from another was listed twice.

### Changed
- Prompt guidance and the `search_papers` description now state the exclusion outright: for a plain topic search, `search_papers` is the only search call — re-running the same query through a per-platform search tool repeats the charge; extra platforms belong in `sources` on the same call. Observed in a real session: `search_papers` (Semantic Scholar + PubMed) plus a parallel `search_semantic` with the same query billed Semantic Scholar twice for the same papers.
- `postpublish` triggers and waits for the npmmirror sync, so installs from the default registry in China see a release within a minute.
- README: complete quick start (Node, pnpm, dsh, plugin, keys) at the top of Install.

## [0.3.1] - 2026-08-16

### Changed
- The repository is now `literaf/dsh-ai4scholar`, matching the npm package name; every link and image URL points at the new name rather than relying on GitHub's rename redirect.

## [0.3.0] - 2026-08-16

### Added
- `search_papers`: one query across several platforms (default Semantic Scholar + PubMed; `sources` may add arXiv and Google Scholar), merged and de-duplicated by DOI / arXiv id / PMID / normalized title; papers found on more than one platform rank first, then each platform's own relevance rank, then citations. Per-platform counts and failures are reported; credits are summed. Config `unifiedSearch`.
- Screenshots in the README.

### Fixed
- Semantic Scholar year filters with an open end (`2022-`, `-2015`) were rejected by the validator.
- Citation/reference/author-paper lists no longer invent a total from the platform's `next` cursor; they report the returned count and a continuation offset.
- PubMed titles, abstracts, and journal names decode HTML entities (`&#x3b2;` → `β`).

## [0.2.0] - 2026-08-16

### Added
- OpenClaw parity — 37 tools: full Semantic Scholar family (bulk search, citations/references, authors, recommendations, batch, open-access download/read), PubMed batch/citations/related, arXiv, bioRxiv/medRxiv, DOI download/read (publisher PDF patterns incl. PLOS, Frontiers, Springer/Nature, Wiley, Elsevier, IEEE, ACM, ACS, RSC, MDPI, arXiv, bioRxiv), `auto_cite` (SSE), `sci_draw`, `get_ai4scholar_credits`.
- Full-text tools return PDF text in slices (`offset` / `max_chars`, default 60,000 characters) via in-process `pdf-parse`.
- Credits: every billed result carries `credits` (charged, remaining, session total) from the API's `X-Credits-*` headers; the model-facing text ends with a credit line; billed tool cards show the charge in their title; the prompt asks the model to close billed turns with a one-line credit note.
- `/ai4scholar` slash command with its own balance card in the chat (keyed `conversation.chat.commandview` renderer).
- Settings card tests the key after saving and on demand through the plugin's host route `GET /ai4scholar/balance` (the browser never sees the key).
- Family toggles (`arxiv`, `biorxiv`, `doi`, `fullText`, `autoCite`, `sciDraw`, `creditsTool`, `command`, `balanceRoute`, `showCredits`) and timeouts (`pdfTimeoutMs`, `generationTimeoutMs`, `readMaxChars`).

### Changed
- `get_semantic_paper_detail` / `get_pubmed_paper_detail` now return `{ paper, credits? }` instead of the bare paper.
- Paper records gained optional `categories` and `extra` (citation contexts/intents on graph results).

## [0.1.0] - 2026-08-16

### Added
- First release: `search_semantic`, `search_semantic_snippets`, `search_semantic_paper_match`, `get_semantic_paper_detail`, `search_pubmed`, `get_pubmed_paper_detail`, `search_google_scholar` as native dsh tools with a shared normalized paper record, Web UI citation cards, system-prompt guidance, per-call credential resolution through `ctx.credentials`, and a Settings → Plugins card that stores the API key.
