#!/usr/bin/env bash
# Vercel's "Ignored Build Step": exit 0 skips the build, exit 1 runs it.
# Skips when nothing the website is built from changed since the last deployment
# of this branch, and builds whenever that can't be worked out.

previous="${VERCEL_GIT_PREVIOUS_SHA:-}"

if [ -z "$previous" ]; then
  echo "No earlier deployment to compare with. Building."
  exit 1
fi

cd "$(git rev-parse --show-toplevel)" || exit 1

# Vercel clones only the latest commits, so the earlier one can be missing.
if ! git cat-file -e "$previous^{commit}" 2>/dev/null; then
  git fetch --quiet --depth=1 origin "$previous" 2>/dev/null || true
fi

git diff --quiet "$previous" HEAD -- . \
  ':(exclude).changeset' \
  ':(exclude).github' \
  ':(exclude).husky' \
  ':(exclude)scripts/grid' \
  ':(exclude)scripts/site' \
  ':(exclude)scripts/test-install' \
  ':(exclude)skills' \
  ':(exclude)test' \
  ':(exclude)vitest.*' \
  ':(exclude).oxlintrc.json' \
  ':(exclude).oxfmtrc.json' \
  ':(exclude,glob)*.md'

case $? in
  0)
    echo "Nothing on the website changed. Skipping the build."
    exit 0
    ;;
  1) echo "The website changed. Building." ;;
  *) echo "Could not compare with $previous. Building." ;;
esac
exit 1
