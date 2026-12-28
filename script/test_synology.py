import base64
import datetime
import unittest

from synology import run


class SynologyTest(unittest.TestCase):
    def setUp(self):
        self.settings = dict(ip="192.168.0.42", mac="aabbccddeeff", start=1320, end=540,
                             gif=base64.b64encode(b"GIF89a4\x00\x10\x00").decode())
        self.apps = ["PixelAgents", "Other"]
        self.changes = []
        self.slot = "/api/custom?name=PDNighteeff"
        self.switch = "/api/switchDiyApp?name=PDNighteeff"
        self.fail = False
        self.waits = []

    def api(self, ip, route, data=None):
        if route == "/getBase":
            return dict(appVer="2", mcuVer="1", mac="AA:BB:CC:DD:EE:FF")
        if route == "/api/customList":
            return dict(apps=self.apps)
        self.changes.append(route)
        if route == self.slot:
            if data:
                self.apps.append(dict(appName="PDNighteeff"))
            else:
                self.apps.remove(dict(appName="PDNighteeff"))
        if self.fail and route == self.switch:
            raise OSError()
        return {}

    def step(self, time, mode="run"):
        run(self.settings, mode, datetime.time.fromisoformat(time), self.api, self.waits.append)

    def test_midnight_and_restore_once(self):
        self.step("21:59")
        self.assertEqual(self.changes, [])
        self.step("22:00")
        self.step("00:00")
        self.step("08:59")
        self.assertEqual(self.changes, [self.slot, self.switch])
        self.step("09:00")
        self.assertEqual(self.waits, [12])
        self.step("09:02")
        self.assertEqual(self.changes, [self.slot, self.switch, "/switchApp", self.slot])
        self.assertEqual(self.apps, ["PixelAgents", "Other"])

    def test_mac_already_restored(self):
        self.step("09:00")
        self.assertEqual(self.changes, [])

    def test_check_and_wrong_device(self):
        self.step("00:01", "check")
        self.settings["mac"] = "000000000000"
        with self.assertRaises(ValueError):
            self.step("01:00")
        self.settings["ip"] = "127.0.0.1"
        with self.assertRaises(ValueError):
            self.step("01:00")
        self.assertEqual(self.changes, [])

    def test_recovery(self):
        self.fail = True
        with self.assertRaises(OSError):
            self.step("23:30")
        self.fail = False
        self.step("23:31")
        self.assertEqual(self.changes, [self.slot, self.switch, self.slot, self.slot, self.switch])

    def test_daytime_and_stop(self):
        self.settings.update(start=600, end=720)
        self.step("00:01")
        self.step("10:20")
        self.step("10:50", "stop")
        self.assertEqual(self.changes, [self.slot, self.switch, "/switchApp", self.slot])


if __name__ == "__main__":
    unittest.main()
