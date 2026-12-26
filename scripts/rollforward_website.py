#!/usr/bin/env python3
"""Update KIWERK static HTML from the approved monthly Thursday rule.

Only event-marked HTML and the dated meeting meta description are changed.
The existing browser-side events.js continues to enhance the same page.
No secrets, attendees, or Teams links are ever written here.
"""
from __future__ import annotations
import argparse
import calendar
import html
import json
import re
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from calendar_rules import holidays  # existing tested, deterministic calendar rule

HOME = ROOT / "landingpage/index.html"
MEETING = ROOT / "landingpage/treffen/index.html"
DATA = ROOT / "landingpage/assets/js/events-data.js"

def month_n(d: date, n: int) -> tuple[int, int]:
    y, m = divmod(d.year * 12 + d.month - 1 + n, 12)
    return y, m + 1

def thursday(y: int, m: int, nth: int) -> date:
    start = date(y, m, 1)
    return start + timedelta(days=(3 - start.weekday()) % 7 + 7 * (nth - 1))

def events(today: date, config: dict) -> list[dict]:
    rows = []
    online = config.get("online") or {}
    for n in range(7):
        y, m = month_n(today, n)
        for kind, nth in (("Präsenz", 1), ("Online", 3)):
            day = thursday(y, m, nth)
            iso = day.isoformat()
            if day < today:
                continue
            if kind == "Online":
                if iso < online.get("start", "9999-12-31") or iso in online.get("excluded", []):
                    continue
                cancellation = (online.get("cancellations") or {}).get(iso)
                info = {"date": iso, "format": kind, "price": None if cancellation else online.get("price"),
                        "time": None if cancellation else online.get("time"),
                        "status": "cancelled" if cancellation else "planned", "cancellation_reason": cancellation,
                        "registration_url": None if cancellation else ((online.get("registration_urls") or {}).get(iso) or online.get("registration_url"))}
            else:
                if iso < config.get("start", "0001-01-01"):
                    continue
                info = {"date": iso, "format": kind, "price": config.get("price"), "time": None,
                        "status": "planned", "city": config.get("city", "Osnabrück")}
                info.update((config.get("overrides") or {}).get(iso, {}))
                if info.get("visibility") == "hidden" or info.get("status") == "cancelled":
                    continue
                if info.get("booking_opens") and today.isoformat() < info["booking_opens"]:
                    info.pop("ticket_url", None)
            info["holiday"] = holidays(day.year).get(day)
            rows.append(info)
    return sorted(rows, key=lambda x: (x["date"], x["format"]))

def esc(s) -> str:
    return html.escape(str(s), quote=True)

def german(iso: str) -> str:
    return iso[8:10] + "." + iso[5:7] + "." + iso[:4]

def online_registration_url(raw) -> str | None:
    if not isinstance(raw, str):
        return None
    try:
        parsed = urlparse(raw)
        if (parsed.scheme == "https" and parsed.hostname
                and parsed.hostname.endswith(".sibforms.com")
                and parsed.path.startswith("/serve/")
                and not parsed.username and not parsed.password):
            return raw
    except ValueError:
        pass
    return None

def ticket_url(e: dict) -> str | None:
    """Apply the same booking conditions as events.js to the public HTML."""
    if (e.get("status") != "confirmed" or e.get("ticket_verified") is not True
            or not all(str(e.get(k) or "").strip() for k in ("venue", "time"))):
        return None
    url = str(e.get("ticket_url") or "")
    try:
        parsed = urlparse(url)
        if (parsed.scheme == "https" and not parsed.username and not parsed.password
                and parsed.hostname in {"eventfrog.de", "www.eventfrog.de", "eventfrog.ch", "www.eventfrog.ch"}):
            return url
    except ValueError:
        pass
    return None

def ticket_button(url: str | None) -> str:
    if not url:
        return '<button class="ticket-button" type="button" disabled>Details folgen</button>'
    return (f'<a class="ticket-button" href="{esc(url)}" target="_blank" '
            'rel="noopener noreferrer">Tickets buchen · Eventfrog</a>')

def row(e: dict) -> str:
    iso = e["date"]
    online = e["format"] == "Online"
    price = e.get("price")
    price_text = "kostenlos" if price == 0 else (f"{price} € pro Person" if price is not None else "")
    status = {"cancelled": "abgesagt", "confirmed": "bestätigt"}.get(e.get("status"), "geplant")
    meta = " · ".join(filter(None, ("Online" if online else "Osnabrück", price_text, status)))
    holiday = f"<p class=\"event-details\">Feiertagskonflikt: {esc(e['holiday'])}. Termin noch zu bestätigen.</p>" if e["holiday"] else ""
    if online and e.get("status") == "cancelled":
        details = [e.get("cancellation_reason") or "Dieses Online-Treffen ist abgesagt."]
        button = '<button class="ticket-button" type="button" disabled>Abgesagt</button>'
    elif online:
        signup = online_registration_url(e.get("registration_url"))
        details = ["Online über Microsoft Teams", e.get("time") or "Uhrzeit folgt",
                   "Einmal anmelden, Teams-Link monatlich per E-Mail erhalten." if signup else
                   "Online-Anmeldung und Teams-Link folgen."]
        button = (f'<a class="ticket-button" href="{esc(signup)}" rel="noopener noreferrer" '
                  'target="_blank">Link per E-Mail erhalten</a>') if signup else (
                  '<button class="ticket-button" type="button" disabled>Online-Anmeldung folgt</button>')
    else:
        url = ticket_url(e)
        details = [e.get("venue") or "Ort folgt", e.get("time") or "Uhrzeit folgt"]
        if e.get("address"):
            details.insert(1, e["address"])
        details.append("Buchung über Eventfrog." if url else "Details und Tickets folgen.")
        button = ticket_button(url)
    detail = "<br>".join(esc(x) for x in details)
    return ('<article class="event-row' + (' event-row--online' if online else '') +
            f'"><div><time datetime="{iso}">{german(iso)}</time><p>{esc(meta)}</p></div>'
            f'<div><p class="event-details">{detail}</p>{holiday}{button}</div></article>')

def event_list_markup(future: list[dict], today: date) -> str:
    """Show three soonest dates on the landing page, with the rest in a disclosure."""
    immediate = "".join(map(row, future[:3]))
    remaining = "".join(map(row, future[3:]))
    more = (
        '<details class="event-list__more"><summary>Weitere Termine anzeigen</summary>'
        '<div class="event-list__additional">' + remaining + '</div></details>'
    ) if remaining else ""
    return ('<section class="event-list" id="termine"><h2>Termine &amp; Tickets</h2>'
            '<p>Jeden ersten Donnerstag im Monat vor Ort in Osnabrück, zwei Wochen später online. '
            'Beim jeweiligen Termin steht, wie die Teilnahme funktioniert.</p>'
            '<div class="event-list__upcoming">' + immediate + '</div>'
            + more +
            f'<noscript><p>Terminstand: {today.isoformat()}. Termine werden täglich aktualisiert.</p></noscript></section>')


def rewrite(today: date) -> bool:
    match = re.match(r"\s*window\.KIWERK_EVENTS\s*=\s*(\{.*\})\s*;\s*$", DATA.read_text(encoding="utf-8"), re.S)
    if not match:
        raise ValueError("Cannot parse existing website event configuration")
    cfg = json.loads(match.group(1))
    future = events(today, cfg)
    physical = [e for e in future if e["format"] == "Präsenz"]
    if not future or not physical:
        raise ValueError("No eligible future meetings")
    next_p = physical[0]
    url = ticket_url(next_p)
    home = HOME.read_text(encoding="utf-8")
    termin_list = event_list_markup(future, today)
    home, c1 = re.subn(r'<section class="event-list" id="termine">.*?</section>', lambda _: termin_list, home, count=1, flags=re.S)
    if c1 != 1:
        raise ValueError("Event list marker not found exactly once")
    # Die drei Ticketlinks im Rundgang nutzen dieselbe geprüfte Buchungs-URL.
    # Der erste steht auch ohne JavaScript im HTML. Die Terminliste bleibt direkt erreichbar.
    day = date.fromisoformat(next_p["date"])
    month = ("Januar", "Februar", "März", "April", "Mai", "Juni", "Juli",
             "August", "September", "Oktober", "November", "Dezember")[day.month - 1]
    label = f"{day.day}. {month} {day.year}"
    time = esc(next_p.get("time") or "Uhrzeit folgt")
    venue = esc(next_p.get("venue") or "Ort folgt")
    city = esc(next_p.get("city") or "Osnabrück")
    address = esc(next_p.get("address") or city)
    price = next_p.get("price")
    cost = "" if price is None else ("Kostenlos" if price == 0 else f"{esc(price)} €")
    detail = cost + (" pro Person" if price else "")
    where = city + (" · " + cost if cost else "")
    if price:
        where += "<span> pro Person</span>"
    action = "Ticket buchen" if url else "Alle Termine"
    def button(href):
        return (f'<a class="ticket" href="{esc(href)}" target="_blank" rel="noopener noreferrer">{action} '
                '<svg class="icon" aria-hidden="true"><use href="#out"/></svg></a>')
    fields = {
        "wann": ('<div class="when"><svg class="icon" aria-hidden="true"><use href="#calendar"/></svg>'
                 f'<div><strong>Do, {label}</strong><small>{time}</small></div></div>'),
        "ort": f'<div class="where"><strong>{venue}</strong><small>{where}</small></div>',
        "buchung": button(url or "treffen/"),
        "plakat": (f'<div class="date-type">{day:%d}<span>.</span>{day:%m}<span>.</span></div>'
                   f'<h2 tabindex="-1">Donnerstag, {label}</h2><p>{time} · {venue}<br>{address}</p>'
                   f'<div class="book">{button("treffen/")}<span>{detail}</span></div>'),
    }
    for key, body in fields.items():
        start, end = f"<!-- {key} -->", f"<!-- /{key} -->"
        home, count = re.subn(start + ".*?" + end, lambda _: start + body + end, home, flags=re.S)
        if count != 1:
            raise ValueError(f"Homepage marker missing or ambiguous: {key}")
    meet = MEETING.read_text(encoding="utf-8")
    meet, c6 = re.subn(r'Nächstes Treffen vor Ort am \d{2}\.\d{2}\.\d{4}',
                        lambda _: 'Nächstes Treffen vor Ort am ' + german(next_p["date"]), meet)
    if c6 < 1:
        raise ValueError("Meeting page metadata marker missing")
    booking = ""
    if url:
        booking = ('<div class="actions">'
                   f'<a class="btn btn--primary" href="{esc(url)}" target="_blank" rel="noopener noreferrer">'
                   '<span class="tick" aria-hidden="true"></span>'
                   f'Tickets für den {german(next_p["date"])} buchen</a></div>')
    meet, count = re.subn(r'<!-- next-tickets -->.*?<!-- /next-tickets -->',
                          lambda _: '<!-- next-tickets -->' + booking + '<!-- /next-tickets -->', meet, flags=re.S)
    if count != 1:
        raise ValueError("Meeting page ticket marker missing or ambiguous")
    changed = False
    for path, new in ((HOME, home), (MEETING, meet)):
        if path.read_text(encoding="utf-8") != new:
            path.write_text(new, encoding="utf-8")
            changed = True
    print("Upcoming from", today, "first physical", next_p["date"], "events", len(future), "changed", changed)
    return changed

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--today", help="YYYY-MM-DD override for dry-run/testing")
    a = parser.parse_args()
    today = date.fromisoformat(a.today) if a.today else __import__("datetime").datetime.now(ZoneInfo("Europe/Berlin")).date()
    rewrite(today)
