#!/usr/bin/env python3
"""Pixel Desk night display. Keep this exported file private.

Synology DSM > Control Panel > Task Scheduler > Create > Scheduled Task >
User-defined script. Use a non-admin account with read access to this file.
Set the NAS time zone to match the Mac. Run daily at one-minute intervals.
Check the pairing first with python3 "/volume1/your-folder/pixel-night.py" --check
Then use python3 "/volume1/your-folder/pixel-night.py" --run
Replace the path with the actual path on your NAS. No pip packages required.
Disable the task before changing the Mac schedule. Re-export for a new schedule
or IP. Use --stop once if the NAS display is still active after disabling.
"""
import argparse
import base64
import datetime
import http.client
import ipaddress
import json
import re
import time

CONFIG = "__PIXEL_DESK_EXPORT__"


def verify_config(config):
    ip = ipaddress.IPv4Address(config["ip"])
    if not any(ip in ipaddress.ip_network(net) for net in
               ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")):
        raise ValueError("Expected a private IPv4 address.")
    if not re.fullmatch("[0-9a-f]{12}", config["mac"]):
        raise ValueError("Expected a paired TC002.")
    start, end = config["start"], config["end"]
    if not (0 <= start < 1440 and 0 <= end < 1440 and start != end):
        raise ValueError("Invalid daily schedule.")
    if len(config["gif"]) >= 59970 or not base64.b64decode(
            config["gif"], validate=True).startswith(b"GIF89a4\x00\x10\x00"):
        raise ValueError("Expected a 52 × 16 GIF.")


def request(ip, route, payload=None):
    # Direct LAN connection, no system HTTP proxy or redirects.
    conn = http.client.HTTPConnection(ip, timeout=4)
    try:
        body = None if payload is None else json.dumps(payload).encode("ascii")
        conn.request("GET" if body is None else "POST", route, body,
                     {"Content-Type": "application/json"})
        response = conn.getresponse()
        if response.status != 200:
            raise ValueError("Clock returned HTTP %d" % response.status)
        data = json.loads(response.read(65536).strip() or b"{}")
        if not isinstance(data, dict) or str(data.get("code", 200)) != "200":
            raise ValueError("Clock declined the request.")
        return data
    finally:
        conn.close()


def run(config, mode, now, call=request, wait=time.sleep):
    verify_config(config)
    ip, mac = config["ip"], config["mac"]
    name = "PDNight" + mac[-4:]
    minute = now.hour * 60 + now.minute
    start, end = config["start"], config["end"]
    active = (minute - start) % 1440 < (end - start) % 1440
    if mode == "run" and minute == end and now.second < 12:
        # Give an awake Mac first opportunity to restore its scene.
        wait(12 - now.second)
    info = call(ip, "/getBase")
    if (not info.get("appVer") or not info.get("mcuVer")
            or re.sub("[:-]", "", info.get("mac", "")).lower() != mac):
        raise ValueError("Different device. Re-export from Pixel Desk.")
    if mode == "check":
        return "Pairing verified. No changes sent."
    apps = call(ip, "/api/customList")["apps"]
    if not isinstance(apps, list):
        raise ValueError("Invalid app list.")
    present = any((a if isinstance(a, str) else a["appName"]) == name for a in apps)
    route = "/api/custom?name=" + name
    if mode == "run" and active:
        if present:
            return "Night display already scheduled."
        call(ip, route, {"image": [{"data": "data:image/gif;base64," + config["gif"],
                                     "position": [0, 0]}]})
        try:
            call(ip, "/api/switchDiyApp?name=" + name, {})
        except (OSError, http.client.HTTPException, ValueError):
            call(ip, route, {})  # Leave the next run free to retry.
            raise
        return "Night display started."
    if present:
        call(ip, "/switchApp", {"type": "tools", "index": 1})
        call(ip, route, {})
        return "Restored clock face."
    return "No night display to restore."


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    for option in ("run", "check", "stop"):
        modes.add_argument("--" + option, dest="mode", action="store_const", const=option)
    args = parser.parse_args()
    if CONFIG.startswith("__"):
        parser.error("Export this helper from Pixel Desk first.")
    try:
        print(run(json.loads(base64.b64decode(CONFIG)), args.mode or "check",
                  datetime.datetime.now()))
    except (OSError, ValueError, KeyError, TypeError, http.client.HTTPException) as error:
        raise SystemExit("Pixel Desk could not complete this run. " + str(error))
