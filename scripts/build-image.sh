#!/usr/bin/env bash
# Builds the container image and tags it with the version and as latest.
# The version comes from the tag v<version> in GITHUB_REF_NAME, as set by the
# release workflow. Run it locally with GITHUB_REF_NAME=v0.0.0-dev.
set -euo pipefail

image="${IMAGE:-ghcr.io/sunberry00/asset-manager-prototype}"
tag="${GITHUB_REF_NAME:?GITHUB_REF_NAME must hold the tag v<version>}"
if [[ ! "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "GITHUB_REF_NAME '$tag' is not a version tag v<major>.<minor>.<patch>" >&2
  exit 1
fi
version="${tag#v}"

# The labels override the ones inherited from the bun base image.
docker build \
  --label "org.opencontainers.image.title=asset-manager-prototype" \
  --label "org.opencontainers.image.description=Atlas asset manager prototype: API and web app" \
  --label "org.opencontainers.image.url=https://github.com/sunberry00/asset-manager-prototype" \
  --label "org.opencontainers.image.created=$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  --label "org.opencontainers.image.source=https://github.com/sunberry00/asset-manager-prototype" \
  --label "org.opencontainers.image.version=${version}" \
  --label "org.opencontainers.image.revision=$(git rev-parse HEAD)" \
  --label "org.opencontainers.image.licenses=Apache-2.0" \
  --tag "${image}:${version}" \
  --tag "${image}:latest" \
  .
