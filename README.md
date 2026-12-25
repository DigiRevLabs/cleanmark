# CleanMark — by [DigiRevLabs](https://digirevlabs.com)

> **Part of the [DigiRevLabs](https://digirevlabs.com) Open-Source Suite** — Explore more native apps, browser tools, and retro games at **[digirevlabs.com](https://digirevlabs.com)**.

1-click distraction-free Reader Mode and **"Copy Page as Clean Markdown for AI"** (ChatGPT, Claude, Cursor, Obsidian) Chrome Manifest V3 extension.

## Features
- **Copy Clean Markdown for AI:** Extracts main article content while stripping navbars, cookie banners, sidebars, ads, and scripts — preserving headings, links, GFM tables, lists, blockquotes, and fenced code blocks with language hints
- **Shadow-DOM Distraction-Free Reader:** 4 curated reading themes (**Obsidian**, **Paper**, **Sepia**, **Nord**), Serif/Sans/Mono typography switcher, font size controls, live reading progress bar, and `Esc` to exit
- **Obsidian Ready:** Optional YAML frontmatter (`title`, `source`, `author`, `site`, `clipped_at`) and 1-click `.md` file download
- **Keyboard Shortcuts & Context Menu:** `Alt+Shift+M` to copy clean Markdown, `Alt+Shift+R` to toggle Reader Mode, plus right-click menu actions with instant confirmation toasts
- **Minimal Permissions & 100% Offline:** Uses `activeTab` + `scripting` only when you invoke it — zero background trackers, zero external API calls

## Install (Load Unpacked)
1. Clone `https://github.com/DigiRevLabs/cleanmark`
2. Open `chrome://extensions` and enable **Developer mode**
3. Click **Load unpacked** and select the `cleanmark` folder

## Test & Package
```bash
node --test tests/cleanmark.test.mjs
swift scripts/generate-icons.swift icons
bash scripts/pack.sh 0.1.0
```

## License
MIT License — Copyright (c) 2026 [DigiRevLabs](https://digirevlabs.com).
