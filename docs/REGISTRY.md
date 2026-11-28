# MCP Registry release

This repository contains the manifest for io.github.ahmedsaeed1-eng/web-quality-mcp version 0.1.0.

The verified distribution is available on [npm](https://www.npmjs.com/package/ahmedsaeed-web-quality-mcp/v/0.1.0). Registry registration is separate; this document does not assert successful registration.

The maintainer-only [registry workflow](../.github/workflows/registry.yml) checks out the immutable release commit `8c0e94a32d752369ab5d860aa51041c42ea96f06`, validates the published package identity and SHA-512 integrity, verifies the official publisher archive checksum, and authenticates via GitHub OIDC. It runs manually from main only. Do not dispatch for a version that has not been verified.

For a later version, publish the matching npm distribution first, verify its exact artifact and executable, update the manifest and release workflow, and then check the resulting registry entry.

See [official MCP Registry guidance](https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/quickstart.mdx).
