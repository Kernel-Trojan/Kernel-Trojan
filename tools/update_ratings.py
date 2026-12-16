#!/usr/bin/env python3
"""Fetch my competitive programming ratings and save them to assets/data/ratings.js.

Run from the site folder:   python3 tools/update_ratings.py
No packages needed. The page shows a rating only once a platform has one; otherwise just the handle.
Codeforces is also fetched live in the browser, so this file is its fallback.
AtCoder, CodeChef and LeetCode block browser requests from other sites, so they come only from here.
"""
import json, re, time, urllib.request
from pathlib import Path

HANDLES = {
    "codeforces": "Kernel_Trojan",
    "atcoder": "Kernel_Trojan",
    "codechef": "kernel_trojan",
    "leetcode": "Kernel_Trojan",
}
OUT = Path(__file__).resolve().parent.parent / "assets" / "data" / "ratings.js"
UA = {"User-Agent": "Mozilla/5.0 (portfolio rating updater)"}


def get(url, data=None, headers=None):
    req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read().decode("utf-8", "replace")


def codeforces(h):
    u = json.loads(get(f"https://codeforces.com/api/user.info?handles={h}"))["result"][0]
    if not u.get("rating"):
        return None
    return {"rating": u["rating"], "max": u.get("maxRating"), "rank": u.get("rank")}


def atcoder(h):
    hist = [c for c in json.loads(get(f"https://atcoder.jp/users/{h}/history/json")) if c.get("IsRated")]
    if not hist:
        return None
    return {"rating": hist[-1]["NewRating"], "max": max(c["NewRating"] for c in hist)}


def codechef(h):
    page = get(f"https://www.codechef.com/users/{h}")
    m = re.search(r'"date_versus_rating":\{"all":(\[.*?\])', page)
    hist = json.loads(m.group(1)) if m else []
    if not hist:
        return None
    ratings = [int(c["rating"]) for c in hist]
    stars = re.search(r'(\d)&#9733;|(\d)★', page)
    out = {"rating": ratings[-1], "max": max(ratings)}
    if stars:
        out["rank"] = (stars.group(1) or stars.group(2)) + "★"
    return out


def leetcode(h):
    q = 'query($u:String!){userContestRanking(username:$u){rating} matchedUser(username:$u){submitStats{acSubmissionNum{difficulty count}}}}'
    d = json.loads(get("https://leetcode.com/graphql", json.dumps({"query": q, "variables": {"u": h}}).encode(),
                       {"Content-Type": "application/json", "Referer": "https://leetcode.com"}))["data"]
    out = {}
    if d.get("userContestRanking") and d["userContestRanking"].get("rating"):
        out["rating"] = round(d["userContestRanking"]["rating"])
    if d.get("matchedUser"):
        solved = next((s["count"] for s in d["matchedUser"]["submitStats"]["acSubmissionNum"] if s["difficulty"] == "All"), 0)
        if solved:
            out["solved"] = solved
    return out or None


def main():
    old = {}
    if OUT.exists():  # keep the last good value if a site is down
        m = re.search(r"window\.RATINGS = (\{.*\});", OUT.read_text(), re.S)
        old = json.loads(m.group(1)) if m else {}
    data = {"updated": time.strftime("%Y-%m-%d")}
    for name, fn in [("codeforces", codeforces), ("atcoder", atcoder), ("codechef", codechef), ("leetcode", leetcode)]:
        try:
            data[name] = fn(HANDLES[name])
            print(f"{name:11} {data[name]}")
        except Exception as e:
            data[name] = old.get(name)
            print(f"{name:11} failed ({e}); kept {data[name]}")
    if {k: v for k, v in data.items() if k != "updated"} == {k: v for k, v in old.items() if k != "updated"}:
        print("no change")  # keep the file as it is, so the daily job makes no empty commits
        return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("/* Written by tools/update_ratings.py. Don't edit by hand. */\nwindow.RATINGS = "
                   + json.dumps(data, indent=2) + ";\n")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
