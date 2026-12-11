# Security Policy

## Supported Versions

Only the latest release on the `main` branch (`v17.x`) is actively maintained with security and stability updates.

## Reporting a Vulnerability

This project is a static client-side interactive HTML5 Canvas presales workbench with a lightweight local Node.js development server (`tools/serve.mjs`).

If you discover a security issue (such as a path traversal bug in `tools/serve.mjs`, XSS in dialogue/HUD rendering, or dependency vulnerability):

1. **Please do not open a public issue** for exploitable vulnerabilities.
2. Use GitHub's **Private Vulnerability Reporting** ("Security" → "Advisories" → "Report a vulnerability") on this repository.
3. Include reproduction steps, affected file paths, and impact assessment.

We aim to acknowledge reports within **72 hours** and provide a fix or mitigation plan promptly.
