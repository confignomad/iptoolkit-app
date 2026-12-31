"""Run IP Toolkit's desktop code on a batch of inputs and print its output text.

Used by __tests__/parity-test.ts to check the TypeScript port against the
Python original. Reads JSON cases on stdin, writes JSON results on stdout.

    python scripts/parity.py scripts/ip-toolkit.py < cases.json

Each case is {"tool": "<_do_ method>", "inputs": {"<entry attr>": "<text>"}}.
The GUI is never created: tkinter and customtkinter are stubbed, and each _do_ method runs
against a stand-in object whose entries return the case's text and whose
_set_output records what the app would have shown.

Random draws come from the same deterministic sequence the test installs on
the TypeScript side, so the random tools can be compared exactly too.
"""

import importlib.util
import ipaddress
import json
import random
import sys
import types

# --- stub the GUI libraries: the module only needs these at import time ----
# tkinter is stubbed too, because some Linux machines have Python without it.
tk = types.ModuleType("tkinter")
tk.font = types.ModuleType("tkinter.font")
sys.modules["tkinter"] = tk
sys.modules["tkinter.font"] = tk.font

ctk = types.ModuleType("customtkinter")
ctk.set_appearance_mode = lambda *_a, **_k: None
ctk.set_default_color_theme = lambda *_a, **_k: None
ctk.CTk = object
sys.modules["customtkinter"] = ctk

# --- Python 3.13 writes IPv4-mapped addresses dotted (::ffff:1.2.3.4); the
# desktop app's tests and the port expect the 3.12 hex form. Restore it, for
# both str() and .exploded.
if sys.version_info >= (3, 13):
    def _str_312(self):
        ip_str = self._string_from_ip_int(self._ip)
        return ip_str + "%" + self._scope_id if self._scope_id else ip_str
    ipaddress.IPv6Address.__str__ = _str_312
    # .exploded changed the same way (0000:...:ffff:1.2.3.4); use the base form.
    ipaddress.IPv6Address._explode_shorthand_ip_string = (
        ipaddress._BaseV6._explode_shorthand_ip_string)

# --- the same deterministic "random" sequence as the test ------------------
MULT = 0x9E3779B97F4A7C15F39CC0605CEDC835
_counter = [0]


def _det_below(n):
    _counter[0] += 1
    return (MULT * _counter[0]) % n


random.randrange = _det_below
random.getrandbits = lambda k: _det_below(1 << k)


class Entry:
    def __init__(self, text):
        self._text = text

    def get(self):
        return self._text


class FakeApp:
    def __init__(self, inputs):
        self.shown = None
        for name, text in inputs.items():
            setattr(self, name, Entry(text))

    def _set_output(self, text):
        self.shown = text


def main():
    spec = importlib.util.spec_from_file_location("ip_toolkit", sys.argv[1])
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    App = module.IPToolkitApp

    results = []
    for case in json.load(sys.stdin):
        _counter[0] = 0
        fake = FakeApp(case["inputs"])
        try:
            getattr(App, case["tool"])(fake)
            results.append({"text": fake.shown})
        except Exception as e:  # the desktop app would raise here
            results.append({"exception": str(e)})
    json.dump(results, sys.stdout)


if __name__ == "__main__":
    main()
