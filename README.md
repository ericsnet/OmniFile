# OmniFile

[Español: README.es.md](README.es.md) · [Open OmniFile on GitHub Pages](https://ericsnet.github.io/OmniFile/)

**A browser-first file viewer and converter, with an optional local service planned for advanced formats.**

OmniFile is a static web app that can be published on GitHub Pages and opened locally. It is designed to make common file previews and conversions accessible from one interface.

## Current features

- Open one or more files from your device using the file picker or drag and drop.
- Preview browser-supported images, PDF, audio, video, source code, subtitles, and common text formats.
- Preview DOCX, ODT, RTF, EPUB, and FictionBook 2 (`.fb2`) text; extract PPTX slide text; inspect XLSX/XLS/ODS spreadsheets; and read ICS calendar events, VCF contacts, and EML headers/body text.
- Inspect ZIP/CBZ archive contents and extract individual files in the browser. EPUB/FB2 reading-order text and M3U/M3U8 playlist entries can be inspected separately.
- Read embedded ID3/Vorbis lyrics or matching .lrc sidecar files when present, with an animated audio-reactive waveform.
- Import a direct file URL when the remote server permits cross-origin browser access (CORS).
- Convert images between PNG, JPEG, WebP, and PDF.
- Convert PDF pages to PNG/JPEG (one page per image; multi-page output is bundled into ZIP), or extract PDF text.
- Convert audio between MP3, WAV, FLAC, OGG Vorbis, M4A and WebM (Opus), or extract the audio track from an MP4, using FFmpeg WebAssembly.
- Preview YAML and convert YAML to JSON; convert JSON to YAML, alongside text, Markdown, HTML, CSV/TSV, DOCX, and spreadsheet conversions to supported outputs such as PDF, HTML, TXT, CSV, or JSON.
- Parse quoted CSV/TSV fields (including delimiters inside quoted values and multiline cells), detect common CSV delimiters, and inspect JSONL/NDJSON records line by line.
- Render HTML and CSS in isolated sandboxed frames; HTML scripts, forms, external requests, and frame navigation are disabled.
- Run `.py`/`.pyw` files with Pyodide (WebAssembly) in a dedicated Web Worker, and `.js` files in a separate Web Worker with no DOM access. Execution is manual and time-limited.
- Process selected local files in the browser; OmniFile does not upload those files to an OmniFile backend.
- Start the local web app with one launcher script; no Node.js packages or Python dependencies are required.
- Switch the interface between English and Spanish using the language selector in the top bar.

## Run locally

**Requirements:** Python 3.9 or newer. The app uses Python's standard library for its local web server; no pip installation is needed.

### Windows

1. Download the repository using **Code → Download ZIP**, then extract it, or clone it with Git.
2. Open the extracted `OmniFile` folder.
3. Double-click `start-local.bat`.
4. Your browser should open OmniFile automatically. If it does not, open the local address printed in the terminal.
5. Keep the terminal open while using the app. Press `Ctrl+C` in the terminal to stop the server.

### Linux / macOS

1. Clone or download the repository and open a terminal in the `OmniFile` folder.
2. Run:

   ```bash
   chmod +x start-local.sh
   ./start-local.sh
   ```

3. Your browser should open automatically. If it does not, use the address printed in the terminal.
4. Press `Ctrl+C` to stop the server.

### Manual method

If you prefer not to use a launcher:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>. You can also run `python run_local.py` to start the app on an available local port and open the browser automatically.

The local server binds only to `127.0.0.1` (your own computer), not to your public network interface. The browser still enforces its normal file access and cross-origin restrictions. The same language selector is available in both local mode and GitHub Pages.

## Format support: what is and isn't included

| Task | Current support |
| --- | --- |
| Image preview | Formats supported by the browser, commonly PNG, JPEG, GIF, WebP, SVG, AVIF (browser-dependent) |
| Image conversion | PNG, JPEG, WebP, PDF; actual output depends on browser encoder support |
| PDF conversion | PDF pages to PNG/JPEG and PDF text to TXT; multi-page images are bundled in ZIP |
| Text/data conversion | TXT/Markdown/HTML to PDF/HTML/TXT; JSON ↔ CSV for supported object arrays/tables |
| Office and ebook preview | DOCX, ODT, RTF and EPUB text; PPTX slide text; XLSX/XLS/ODS worksheets |
| Calendar, contacts and email | ICS event summaries, VCF contact fields and basic EML headers/body text; ICS/VCF JSON export |
| Structured text | Jupyter notebook cells and text outputs; XML/XSD/XSL formatting; RTF and FictionBook text extraction |
| Code interpretation | Sandboxed HTML/CSS preview; Python via Pyodide/WebAssembly; JavaScript via a dedicated Worker |
| YAML | Parsed preview as JSON; YAML to JSON and JSON to YAML conversion |
| Archive and playlist preview | ZIP/CBZ listing and extraction; EPUB/FB2 text extraction; M3U/M3U8 playlist entries and JSON export |
| `.enc` file inspection | Raw hexadecimal and printable-byte preview (first 512 bytes), file metadata, and original-file download; no decryption |
| Embedded audio lyrics | ID3 USLT/SYLT plus detected LYRICS/UNSYNCEDLYRICS comments; only if metadata exists |
| Image to PDF | Yes, via jsPDF CDN; image is placed on a PDF page |
| PDF preview | Browser PDF viewer support required |
| Text and source preview | TXT, Markdown, JSON/JSONL, YAML, TOML, INI, XML, HTML, CSV/TSV, subtitles, logs, and many programming languages; plain-text preview capped at 2 MB |
| Audio/video preview | Browser-supported codecs and containers only |
| Audio conversion | MP3, WAV, FLAC, OGG Vorbis, M4A (AAC) and WebM (Opus) via FFmpeg WebAssembly; any supported input can target the other formats |
| MP4 to MP3 | Supported: extracts the first audio track with FFmpeg |
| Office documents, archives, CAD, 3D, proprietary formats | **No universal support yet**; format-specific libraries or external local tools are needed |

“Universal” is the long-term goal, not a claim that every file type is supported today. PPTX preview extracts slide text but does not render layouts, images, transitions, or animations. Jupyter notebooks show cell source and text outputs without executing code. XML/XSD/XSL files are parsed and formatted as XML. ODT and RTF are processed as text extraction. EPUB extracts XHTML text in spine reading order without rendering page layout. ICS and VCF previews show recognized fields, not a full calendar or address-book application. `.enc` is a generic extension, not one universal encryption format. OmniFile displays a raw hexadecimal/ASCII view of the first 512 bytes and file metadata; it does not decrypt the content. A file extension alone does not guarantee a format can be decoded.

## GitHub Pages

The repository is configured to deploy through GitHub Actions. The site is available at <https://ericsnet.github.io/OmniFile/> once the latest workflow run finishes. You can check **Actions** in the repository if the deployment is still pending.

## Security: code runs only in limited browser sandboxes

OmniFile treats uploaded files as untrusted. HTML and CSS previews run in sandboxed iframes with scripts and network requests disabled. Python runs through Pyodide/WebAssembly in a dedicated Worker; JavaScript runs in a separate Worker without DOM access. Execution is started only after the user presses **Run code**, and workers are terminated after a time limit. These are constrained browser environments, not full operating systems or Node.js. They do not provide access to the user's local files or native executables. Other source formats remain text-only. SVG is shown as source text, DOCX previews use plain-text extraction, spreadsheet previews build DOM nodes with `textContent`, and PDFs are rendered to canvas. Markdown and generated DOCX HTML are sanitized before use.

These controls reduce exposure but are not a formal security boundary or a guarantee that browser engines, WebAssembly runtimes, or third-party parsers are vulnerability-free. Do not run code from sources you do not trust.

## Privacy and limitations

- Files selected from your device stay in the browser unless you explicitly open a remote URL. This app has no upload endpoint.
- URL import uses `fetch()`; the remote host must allow cross-origin access. A normal web page URL is not necessarily a direct file URL.
- jsPDF, PDF.js, Mammoth, SheetJS, JSZip, and Google Fonts can load from external CDNs. The FFmpeg wrapper and worker are served from `vendor/ffmpeg` (about 7 KB); the FFmpeg core (about 31 MB) downloads from jsDelivr on first media conversion. Related tools require internet access the first time they are used; conversion will fail if a required CDN is unavailable.
- Very large files or images may exceed browser memory limits.
- This is a browser-based app, not a privileged filesystem browser. The browser requires you to select files and cannot read arbitrary paths from your computer.
- Running OmniFile locally currently means serving the web interface from your computer. It does **not** yet include a local FFmpeg conversion backend. Advanced conversions such as MP4 → MP3, video transcoding, full Office fidelity, CAD/3D formats, and batch media processing still need additional tools and integration.

## Roadmap

- [ ] Optional local conversion service with explicit format capability checks
- [x] FFmpeg-backed audio conversion (MP3, WAV, FLAC, OGG, M4A) and MP4 audio extraction
- [ ] Video conversion beyond MP4 audio extraction
- [ ] Additional document and archive formats
- [ ] Conversion queue, progress, cancellation, and batch downloads
- [ ] Tests for format detection and conversion errors

## Development

The project uses plain HTML, CSS, and JavaScript with no build step, plus a Python standard-library launcher for local use. Keep the compatibility table in this README aligned with the actual implementation.

## License

No license has been added yet. Unless a license is provided, public visibility does not automatically grant permission to reuse, modify, or redistribute the code.
