# Security

## Report a vulnerability

Use [private vulnerability reporting](https://github.com/alvaro-alvarez-redondo/limbo/security/advisories/new). Do not open a public issue.

## What Limbo protects

Limbo has no server. The only secret it handles is the optional GitHub token used for sync.

- The token is stored in plain text in the browser's `localStorage`, on the device where you entered it.
- It is sent only to `api.github.com`. A Content Security Policy in `index.html` blocks scripts from other origins and connections to any other host.
- Use a fine-grained token limited to one private repository, with **Contents: Read and write** only, and an expiry date. Revoke it on GitHub if a device is lost.

Anything that can run script on the app's origin, or read the browser profile, can read the token. Reports about either are in scope.
