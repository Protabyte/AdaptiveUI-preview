# Contributing

AdaptiveUI is an experimental developer preview. The most useful contribution is a small example of something that surprised you.

## Report a problem

For a security problem, follow [SECURITY.md](SECURITY.md) instead. For anything else, open an issue with:

- the version,
- the smallest catalog, layout text or figure that shows it, with made-up data,
- what you expected, and which rule of the [contract](docs/CONTRACT.md) says so, if you know it.

Please send no customer data, credentials or internal names.

## Propose a change

**Open an issue first.** The library is small on purpose, and its [roadmap](README.md#roadmap) says what is not planned. A pull request without an earlier issue may be closed.

You need Node.js 22.18 or later.

```bash
npm install
npm run check
```

- **The contract comes first.** If a change alters what the library answers, the contract changes with it and gets a new version.
- **Expected answers are not adjusted to the code.** An answer in `conformance/` changes only with the contract, with a reason, and after someone who did not write the code has derived it again.
- **A new test needs its name in `test/required.txt`.** The run fails for a test that is missing, skipped or not listed.
- **After a change in `src/` or `examples/`**, run `npm run demo` to rebuild the demo page.
- **No runtime dependencies.** The library reads nothing, sends nothing and calls no model.

You keep the copyright in what you contribute. Unless you say otherwise, it is licensed under Apache-2.0, as section 5 of the [license](LICENSE) says.

## How this preview is maintained

The maintainer is David DeWitt ([@dkdewitt](https://github.com/dkdewitt)). All of this is best effort, without promised times.

| | |
|---|---|
| **Order of work** | Security problems, then wrong answers, then crashes, then documentation, then ideas |
| **Versions** | Only the latest preview is corrected. A published version is never replaced: a correction gets a new number |
| **Changes that break something** | Possible in every preview. The [changelog](CHANGELOG.md) names each one |
| **A serious defect** | The changelog and an advisory or a pinned issue say which versions are affected and what to do. The affected version is marked as deprecated on npm |
| **Dependencies** | None at run time. The build and test tools that `package.json` names have fixed versions, which are reviewed before each release |
| **The end** | If the preview is no longer maintained, the readme and npm will say so. The code stays available under its license |
