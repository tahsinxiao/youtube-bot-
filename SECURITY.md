# Security policy

## Reporting a vulnerability

Please use GitHub’s private security advisory flow for this repository. Do not include API keys, proxy passwords, session cookies, or other secrets in a public issue.

## Security boundaries

- `YOUTUBE_API_KEY` is read only in the server route and is never returned to clients.
- Live proxy reachability is disabled unless an administrator sets an exact `PROXY_CHECK_ALLOWLIST`.
- The proxy check route rejects private/reserved DNS results and arbitrary target URLs.
- The route checks only gateway socket reachability; it does not send traffic through a proxy.
- Proxy passwords are kept in page memory and stripped from local persistence, exports, and logs.
- Browser-local state is not a replacement for encrypted team storage.

For a public or multi-user deployment, add authentication, rate limiting, a restrictive gateway allowlist, encrypted secret storage, and server-side authorization before storing operational data.

## Supported versions

Security fixes are applied to the latest commit on the default branch.
