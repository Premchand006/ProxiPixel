# Security policy

## Supported versions

Security fixes go into the latest release on `main`.

| Version | Supported |
| :------ | :-------: |
| 1.x     |    Yes    |
| < 1.0   |    No     |

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub's
[private vulnerability reporting](https://github.com/Premchand006/ProxiPixel/security/advisories/new).
Do not open a public issue.

Include:

- what an attacker can do, and which part of the app is affected
- steps or a proof of concept that reproduces it
- the browser and version, if the issue is client-side

You can expect an acknowledgement within 3 working days and an assessment within 10.
Once a fix ships, the advisory is published with credit to you, unless you ask to stay
anonymous.

## Scope

In scope:

- anything that sends a user's media off the device without them choosing to save it
- authentication, row-level security, share links and server actions
- Content-Security-Policy bypasses and cross-site scripting
- vendored runtime assets in `public/vendor` and `lib/engine/watermark/vendor`

Out of scope:

- vulnerabilities in a dependency that the app cannot reach; report those upstream
- missing hardening headers on preview deployments
- rate-limit bypasses that only work when Upstash Redis is not configured

## How the app is hardened

See [Security & privacy](./README.md#security--privacy) in the README.
