# Dependency inventory

The current package manifest declares no runtime or development npm dependencies. Tests use Node.js built-ins. The CI workflow uses GitHub checkout and setup-node actions and checks out a pinned Neutron revision for conformance tests.

Review the manifest and workflow again before release. Record any new dependency, its purpose, license, version, and security implications. Verify the pinned reference revision against the intended Electa specification. This inventory does not complete the release security audit.
