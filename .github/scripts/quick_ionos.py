"""Einmaliger Mobil-Release. Vorhandener IONOS-Publisher sichert, prüft und tauscht die Startseite zuletzt."""
import os
import sys
import publish_schedule

if __name__ == "__main__":
    if os.environ.get("GITHUB_REF") != "refs/heads/release/mobil-20261226":
        raise SystemExit("Unexpected release branch")
    publish_schedule.FILES = (
        "assets/werkstatt/raum.js",
        "assets/werkstatt/runde.css",
        "index.html",
    )
    try:
        publish_schedule.main()
    except Exception as exc:
        print("Release failed: " + type(exc).__name__, file=sys.stderr)
        sys.exit(1)
