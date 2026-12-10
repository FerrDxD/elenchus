# Security Policy

## Supported Versions

The version in `package.json` is authoritative (`2.0.0` at the time of
writing). Only the latest `2.0.x` release receives security updates.

| Version | Supported          |
| ------- | ------------------ |
| 2.0.x   | :white_check_mark: |
| < 2.0   | :x:                |

## Reporting a Vulnerability

We take the security of Elenchus seriously. If you discover a security
vulnerability within this project, please send an email to
**ferdi@nawasena.site** rather than creating a public issue.

Please include the following information in your report:

- A description of the vulnerability and its impact.
- Steps to reproduce the vulnerability.
- Any relevant code snippets or logs.

## What to expect

- **Acknowledged within 7 days** of the report.
- An initial assessment (severity and a rough fix window) within 14 days.
- Once the issue is resolved, we will publish a security advisory and notify you
  before the fix is disclosed publicly.

Please give us a reasonable window to ship a fix before disclosing the issue
publicly.

Thank you for helping keep this project secure!

## Security posture

- The app is fully client-side: no backend, no accounts, no analytics, no
  third-party requests, and **no runtime dependencies** (all packages are
  dev/build tooling).
- The only persisted state is local progress and two preference flags in
  `localStorage`; see [PRIVACY.md](PRIVACY.md) for the complete inventory,
  retention and deletion paths.
- Level completion is validated on the client, so it proves nothing beyond
  the local browser profile. Never base rewards, rankings or certificates on
  it without server-side validation.
- Deployment hardening (HTTPS/HSTS/CSP/headers) is the hosting owner's
  responsibility; the checklist lives in [PRIVACY.md](PRIVACY.md).
