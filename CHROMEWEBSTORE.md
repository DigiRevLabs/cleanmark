# Chrome Web Store Listing — CleanMark

> Last Updated: 2026-12-25

## Store Listing

**Extension Name**
CleanMark — Reader Mode & Copy as Markdown for AI

**Short Description**
1-click distraction-free reader mode and clean Markdown copier for ChatGPT, Claude, and Obsidian. 100% offline, zero tracking.

**Detailed Description**
CleanMark turns cluttered web pages into clean, distraction-free reading views or LLM-ready Markdown in one click.

Key features:
Copy any article or documentation page as clean Markdown ready for ChatGPT, Claude, Cursor, or Obsidian
Automatically removes navbars, ads, cookie banners, popups, and sidebars while preserving headings, code blocks with language tags, links, blockquotes, and GFM tables
Optional YAML frontmatter export and 1-click .md file download
Distraction-Free Reader Mode overlay with Obsidian, Paper, Sepia, and Nord themes, font family and size controls, and a top reading progress bar
Keyboard shortcuts (Alt+Shift+M to copy Markdown, Alt+Shift+R to toggle Reader Mode) and right-click context menu shortcuts

Privacy by design:
CleanMark runs 100% locally inside your browser. It makes zero network requests, collects zero user data, requires no account, and uses activeTab so it only touches a page when you click the extension or press a shortcut.

Support and open-source code:
https://github.com/DigiRevLabs/cleanmark

**Category**
Productivity

**Single Purpose**
Extracts main article content from the active web page to display a distraction-free reader view or export clean Markdown locally.

**Primary Language**
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 | ⬜ Capture before upload | — |
| Screenshot 2 [RECOMMENDED] | 1280×800 | ⬜ Capture before upload | — |

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `activeTab` | permissions | Grants temporary access strictly to the currently active tab when the user clicks the extension icon, uses a context menu item, or triggers a keyboard shortcut to extract the article. |
| `scripting` | permissions | Injects `content/page-bridge.js` on demand into the active tab to parse the DOM into Markdown or mount the Shadow DOM Reader Mode overlay. |
| `storage` | permissions | Stores user preferences locally (Reader theme, font family, font size, YAML frontmatter, links/images toggles) in `chrome.storage.local`. |
| `contextMenus` | permissions | Adds right-click page options to copy clean Markdown or toggle Distraction-Free Reader Mode. |
| `clipboardWrite` | permissions | Writes the converted Markdown directly to the user's clipboard when they click Copy Markdown or use the shortcut. |

## Privacy & Data Use

**Does the extension collect user data?** No

- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL**: `https://digirevlabs.com/privacy`

## Distribution

**Visibility**: Public
**Regions**: All regions
**Pricing**: Free

## Developer Info

**Publisher Name**: DigiRevLabs
**Contact Email**: hello@digirevlabs.com
**Support URL**: https://github.com/DigiRevLabs/cleanmark/issues
**Homepage URL**: https://digirevlabs.com/projects/cleanmark

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 0.1.0 | 2026-12-25 | Initial release with Reader Mode, AI Markdown copy, YAML frontmatter, and shortcuts | Draft |
