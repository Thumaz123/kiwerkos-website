"""Regression tests for the website rollforward and publication markup."""
import json
import unittest
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import rollforward_website as site
from rollforward_website import events, row, thursday, german, event_list_markup

CONFIG = {
    "start": "2026-11-05", "city": "Osnabrück", "price": None,
    "online": {"start": "2026-11-19", "label": "Online", "price": 0},
    "overrides": {"2026-12-03": {"price": 10}}
}

class WebsiteRollforwardTests(unittest.TestCase):
    def test_ticket_link_on_both_pages_and_removal_after_meeting(self):
        url = "https://eventfrog.de/de/p/example.html"
        meeting = dict(status="confirmed", venue="ICO", time="18:30 Uhr", price=10,
                       ticket_url=url, ticket_verified=True, booking_opens="2026-12-17")
        cfg = dict(CONFIG, overrides={"2027-01-07": meeting})
        with TemporaryDirectory() as tmp:
            home, meet, data = (Path(tmp) / name for name in ("index.html", "meet.html", "data.js"))
            home.write_text(site.HOME.read_text(encoding="utf-8"), encoding="utf-8")
            meet.write_text(site.MEETING.read_text(encoding="utf-8"), encoding="utf-8")
            data.write_text("window.KIWERK_EVENTS = " + json.dumps(cfg) + ";", encoding="utf-8")
            with patch.multiple(site, HOME=home, MEETING=meet, DATA=data):
                for day, active in ((date(2026, 12, 16), False), (date(2026, 12, 17), True),
                                    (date(2027, 1, 7), True), (date(2027, 1, 8), False)):
                    site.rewrite(day)
                    self.assertEqual(home.read_text(encoding="utf-8").count(url), 2 if active else 0)
                    self.assertEqual(meet.read_text(encoding="utf-8").count(url), 1 if active else 0)

    def test_only_confirmed_verified_eventfrog_links(self):
        event = dict(status="confirmed", ticket_verified=True, time="18:30 Uhr", venue="ICO",
                     ticket_url="https://eventfrog.de/de/p/example.html")
        for change in (dict(ticket_verified=False), dict(status="planned"), dict(time=""),
                       dict(ticket_url="https://eventfrog.de.example.com/"), dict(ticket_url="http://eventfrog.de/")):
            self.assertIsNone(site.ticket_url(dict(event, **change)))

    def test_expired_november_meeting_removed(self):
        upcoming = events(date(2026, 11, 22), CONFIG)
        days = [e["date"] for e in upcoming]
        self.assertNotIn("2026-11-19", days)
        self.assertEqual(days[:4], ["2026-12-03", "2026-12-17", "2027-01-07", "2027-01-21"])

    def test_after_thursday_rollforward(self):
        upcoming = events(date(2026, 12, 4), CONFIG)
        self.assertEqual(upcoming[0]["date"], "2026-12-17")
        self.assertEqual(next(e["date"] for e in upcoming if e["format"] == "Präsenz"), "2027-01-07")

    def test_christmas_online_cancellation(self):
        cfg = dict(CONFIG, online=dict(CONFIG["online"],
                   registration_url="https://78be9161.sibforms.com/serve/example",
                   cancellations={"2026-12-17": "Das Online-Treffen entfällt aufgrund der bevorstehenden Feiertage."}))
        upcoming = events(date(2026, 12, 4), cfg)
        self.assertEqual([e["date"] for e in upcoming[:3]], ["2026-12-17", "2027-01-07", "2027-01-21"])
        cancelled = upcoming[0]
        self.assertEqual(cancelled["status"], "cancelled")
        self.assertIsNone(cancelled["registration_url"])
        self.assertIn("Feiertage", row(cancelled))
        self.assertIn("Abgesagt", row(cancelled))
        self.assertNotIn("href=", row(cancelled))
        self.assertEqual(upcoming[2]["status"], "planned")
        self.assertIn("Link per E-Mail erhalten", row(upcoming[2]))
        self.assertNotIn("2026-12-17", [e["date"] for e in events(date(2026, 12, 18), cfg)])

    def test_same_day_is_still_visible(self):
        upcoming = events(date(2026, 12, 3), CONFIG)
        self.assertEqual(upcoming[0]["date"], "2026-12-03")

    def test_holiday_flagged_without_moving_it(self):
        upcoming = events(date(2027, 5, 1), CONFIG)
        x = next(e for e in upcoming if e["date"] == "2027-05-06")
        self.assertEqual(x["holiday"], "Christi Himmelfahrt")
        self.assertIn("Feiertagskonflikt", row(x))

    def test_private_teams_url_never_exported(self):
        cfg = dict(CONFIG)
        cfg["online"] = dict(CONFIG["online"], access="https://teams.microsoft.com/private-secret")
        upcoming = events(date(2026, 12, 1), cfg)
        online = next(e for e in upcoming if e["format"] == "Online")
        self.assertNotIn("teams.microsoft.com", row(online))
        self.assertIn("Teams-Link", row(online))

    def test_online_signup_requires_unique_checked_form_url(self):
        upcoming = events(date(2026, 11, 23), CONFIG)
        online = next(e for e in upcoming if e["format"] == "Online")
        content = row(online)
        self.assertIn("Online-Anmeldung folgt", content)
        self.assertIn('type="button" disabled', content)
        self.assertNotIn('href="#termin-erinnerung"', content)
        cfg = dict(CONFIG)
        cfg["online"] = dict(CONFIG["online"], registration_urls={
            "2026-12-17": "https://78be9161.sibforms.com/serve/example"
        })
        online = next(e for e in events(date(2026, 11, 23), cfg) if e["format"] == "Online")
        self.assertIn("Link per E-Mail erhalten", row(online))
        self.assertIn("https://78be9161.sibforms.com/serve/example", row(online))
        self.assertIn('rel="noopener noreferrer"', row(online))
        cfg["online"]["registration_urls"]["2026-12-17"] = "https://example.com/teams-secret"
        self.assertNotIn("teams-secret", row(next(e for e in events(date(2026, 11, 23), cfg) if e["format"] == "Online")))

    def test_shared_online_signup_works_for_each_month(self):
        cfg = dict(CONFIG, online=dict(CONFIG["online"], time="18:30 Uhr",
                   registration_url="https://78be9161.sibforms.com/serve/example"))
        online = [e for e in events(date(2026, 11, 23), cfg) if e["format"] == "Online"]
        self.assertGreaterEqual(len(online), 2)
        for event in online:
            self.assertIn("Link per E-Mail erhalten", row(event))
            self.assertIn("18:30 Uhr", row(event))

    def test_compact_upcoming_list_preserves_future_dates(self):
        future = events(date(2026, 11, 23), CONFIG)
        markup = event_list_markup(future, date(2026, 11, 23))
        visible, hidden = markup.split('<details class="event-list__more">', 1)
        self.assertEqual(visible.count('<article class="event-row'), 3)
        self.assertEqual(hidden.count('<article class="event-row'), len(future) - 3)
        self.assertIn('Weitere Termine anzeigen', hidden)
        self.assertIn('2026-12-03', visible)
        self.assertNotIn('2027-02-04', visible)

    def test_short_list_has_no_empty_expander(self):
        future = events(date(2026, 11, 23), CONFIG)[:2]
        markup = event_list_markup(future, date(2026, 11, 23))
        self.assertEqual(markup.count('<article class="event-row'), 2)
        self.assertNotIn('event-list__more', markup)

    def test_html_escaping(self):
        e = {"date": "2027-01-07", "format": "Präsenz", "venue": '<script>alert("x")</script>',
             "price": None, "time": None, "holiday": None, "status": "planned"}
        text = row(e)
        self.assertNotIn("<script>", text)
        self.assertIn("&lt;script&gt;", text)

if __name__ == "__main__":
    unittest.main()
