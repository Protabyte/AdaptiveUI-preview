# Security

**Please report a security problem in private.** Open a [private report](https://github.com/Protabyte/AdaptiveUI-preview/security/advisories/new), or choose **Security > Report a vulnerability** on the repository page. You need a GitHub account. Don't open a public issue for it.

The security contact is David DeWitt ([@dkdewitt](https://github.com/dkdewitt)).

If GitHub does not offer you the private report, open an issue that says only that you want to report a security problem. Leave out every detail. You will be told how to continue.

## What to send

- The version, and the version of Node.js or the browser.
- The smallest input that shows the problem: a catalog, a layout text or a figure.
- What you expected, and what happened.

**Use made-up data.** Please send no customer data, passwords, keys or internal names. If you can only show the problem with real data, describe it in words first.

## What counts

A security problem is, for example:

- A layout is accepted although a name is not in the catalog, or a member is not allowed.
- A refusal repeats part of the refused input.
- An accepted layout or figure can still be changed, or differs from what was checked.
- Checking plain data runs code that came with it, or never ends.

Some limits are known and described in the [readme](README.md#limitations): there is no limit on the size of the text, a JavaScript `Proxy` is not detected, and the library grants no permission. It is not a sandbox.

## What happens then

1. The maintainer reads the report and tries to reproduce it.
2. The report stays private until there is a correction or a warning to publish.
3. A correction is a new version. The [changelog](CHANGELOG.md) and a security advisory on GitHub say which versions are affected and what to do. The affected version is marked as deprecated on npm.
4. You are named in the advisory only if you want to be.

## Supported versions

| Version | Security corrections |
|---|---|
| The latest preview | Yes, best effort |
| Older previews | No. Please update |

This is a developer preview, not for production use. No response time is promised.
