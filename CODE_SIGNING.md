# Code signing policy

RedPanda Launcher is applying for free code signing. The application is pending approval. Existing unsigned builds, including 0.3.8, have no SignPath signature.

If approved, the attribution for releases signed through the program will be **Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/)**.

## Responsibilities

[The repository owner, t1m0nch1k](https://github.com/t1m0nch1k), is the author, reviewer of external contributions and release approver. External contributors cannot authorize signing. Everyone with repository write access or signing access must use multi-factor authentication. The maintainer must review external changes, including build scripts and dependency updates, before release.

## Release procedure

1. Review the release commit, source changes, licenses, locked dependencies and build workflow. Match the Git tag to the product version.
2. Build from the public repository using GitHub Actions. Only project-built Windows launcher and setup executables are eligible. Never submit Minecraft, Java, loaders, mods or user-supplied binaries for signing.
3. The approver must verify the source revision, build origin, filenames, product names and versions for each request. Sign the launcher before embedding it, then sign the installer. Both must identify RedPanda Launcher and the same release version.
4. Verify the signatures and timestamps before publishing signed builds. Compute SHA-256 after signing. Release notes must link to this policy and identify signing status.

## Verification and reporting

Download from [GitHub Releases](https://github.com/t1m0nch1k/RedPanda-Launcher/releases). In Windows, open Properties → Digital Signatures and inspect the signature details. Compare the SHA-256 with the release checksum. If a promised signature is absent or invalid, stop and [report the issue](SECURITY.md).

[Desktop privacy policy](PRIVACY.md) · [Website privacy policy](https://www.redlauncher.ru/privacy)
