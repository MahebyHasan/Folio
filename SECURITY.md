# Security Policy

## Scope

Folio is a local-first application. It has no server, no accounts, and no network calls that carry
your financial data: everything is stored on your device (browser local storage, or the app's
WebView data on Windows). Please keep this in mind when assessing risk.

## Data at rest

Folio's data is **not encrypted**. Accounts, transactions, budgets and settings are stored as plain
JSON in the device's app storage, so anyone with access to the operating-system user profile — a
shared account, an unlocked machine, or a backup/sync tool that copies the profile — can read them.
Backups exported from Settings are plain JSON for the same reason. Keep backup files somewhere
private. Encryption at rest is a known gap, tracked in `SECURITY_AUDIT.md` (S-04).

## Hardening notes for contributors

These are deliberate and should not be "fixed" without understanding why they are there:

- **`style-src 'unsafe-inline'` in the desktop CSP.** React inline `style` props and Motion require
  it. It is bounded because `img-src` allows only `self`, `data:` and `blob:`, so CSS-based
  exfiltration to a remote origin is not possible.
- **`connect-src` includes `ipc:` and `http://ipc.localhost`.** The app makes no IPC calls today,
  but Tauri's IPC initialisation needs these. Narrowing further risks a blank window for no
  practical gain.
- **`freezePrototype` is enabled.** If a dependency ever mutates `Object.prototype`, the app will
  fail loudly rather than silently accept prototype pollution. Do not disable it to work around a
  library; replace or patch the library instead.
- **The Tauri capability set is empty on purpose.** `src-tauri/capabilities/default.json` grants no
  commands, because the frontend calls none: data lives in the webview's own storage and the app
  shell only serves its bundled assets. Adding `core:default` back would hand a script that
  managed to run in the webview 92 commands across nine groups — window (28), webview (4),
  event (4), path (8), app (8), resources (1), tray (12), menu (22) and image (5), including
  toggling devtools. Add a permission only when code actually calls it, and add the narrowest one.

## Reporting a vulnerability

Please **do not** open a public issue for security problems. Instead, report them privately through
GitHub's [security advisories](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities)
for this repository (the "Report a vulnerability" button on the Security tab).

Include:

- A description of the issue and its impact.
- Steps to reproduce, or a proof of concept.
- The affected version or commit.

You can expect an acknowledgement, and credit in the fix notes if you would like it.

If you cannot use GitHub advisories, email **info@theexceptional.xyz** (The Exceptional Technology)
with the same details instead.

## Supported versions

The latest release on the default branch is supported with security fixes.
