#!/usr/bin/env python3
"""Render the server .env from CI/CD variables.

Usage: python3 ci/render_env.py ci/deploy-env-vars.txt > /tmp/app.env

Every name in the contract file must be present in the environment;
a missing variable fails the deploy before anything is shipped.
"""
import os
import sys


def main() -> int:
    contract = sys.argv[1]
    missing = []
    lines = []
    with open(contract) as f:
        for raw in f:
            name = raw.strip()
            if not name or name.startswith("#"):
                continue
            value = os.environ.get(name)
            if value is None or value == "":
                missing.append(name)
            else:
                lines.append(f"{name}={value}")
    if missing:
        print(f"Missing required CI/CD variables: {', '.join(missing)}",
              file=sys.stderr)
        return 1
    print("\n".join(lines))
    return 0


if __name__ == "__main__":
    sys.exit(main())
