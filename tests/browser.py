"""Headless WebGL smoke test. Usage: python tests/browser.py (Playwright + Chromium)."""
import csv
import io
import json
import os
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url):
    page = browser.new_page(viewport={"width": 1190, "height": 825}, accept_downloads=True)
    errors = []
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") and not r.url.startswith(url) else None)
    page.set_default_timeout(40000)
    page.goto(url + '#stack')
    page.wait_for_selector("#loadingOverlay", state="hidden")
    page.wait_for_function("document.getElementById('timeline').max > 1")
    assert page.locator("[data-scene]").count() == 36

    def click(selector):
        page.locator(selector).click()

    def export(button):
        click("#export")
        with page.expect_download() as handle:
            click(button)
        return handle.value.path().read_bytes()

    click("#startDomino")
    page.wait_for_function("Number(document.getElementById('timeline').max) >= 40")
    click("#pauseBtn")
    click("#stepOnceBtn")
    frame = int(page.locator("#timeline").get_attribute("max"))
    snapshot = json.loads(export("#exportJsonBtn"))
    assert len(snapshot["rigidBodies"]) == 88
    assert snapshot["simTimeSec"] == frame / 60
    assert min(body["position"][1] for body in snapshot["rigidBodies"][-16:]) < .80
    samples = list(csv.DictReader(io.StringIO(export("#csv").decode())))
    assert len(samples) == min(frame + 1, 3601)
    assert abs(float(samples[-1]["sim_time_s"]) - snapshot["simTimeSec"]) < 1e-6
    assert export("#picture").startswith(b"\x89PNG\r\n\x1a\n")
    print("pose, CSV and PNG exports passed", flush=True)

    page.locator("#timeline").press("ArrowLeft")
    assert page.locator("#returnLive").is_visible()
    assert page.locator("#gravSlider").is_disabled()
    click("#stepOnceBtn")
    assert page.locator("#returnLive").is_hidden()
    assert json.loads(export("#exportJsonBtn")) == snapshot
    click("#resetSceneBtn")
    click("#langToggleBtn")
    assert page.locator("html").get_attribute("lang") == "en"
    click("[data-solver=PGS]")
    click("[data-grav='-1.62']")
    click("#spawnBatchBtn")
    page.keyboard.press("Space")
    result = json.loads(export("#exportJsonBtn"))
    assert result["solver"] == "PGS"
    assert result["gravity"][1] == -1.62
    assert len(result["rigidBodies"]) == 95, len(result["rigidBodies"])
    click("#defaults")
    click("#expandGraph")
    page.wait_for_selector("#telemetryBody tr")
    assert page.locator("#telemetryBody tr").count() == 4
    click("#closeData")
    click("#focusMode")
    assert page.locator("#library").is_hidden()
    page.keyboard.press("Escape")
    assert page.locator("#library").is_visible()
    print("replay, controls, hotkeys and scope passed", flush=True)

    large = ["spectrometer", "diffraction", "compression", "gyroscopes", "parachutes", "domains"]
    for scene in large + ["suspension","fabric","rover","ships","sluice","bridge","quake","collision","projectile","cradle", "galton", "friction", "pendulum", "articulation", "wrecking", "pachinko", "orbital", "stack"]:
        click("[data-scene=" + scene + "]")
        page.wait_for_function("Number(document.getElementById('timeline').max) >= 2")
        click("#pauseBtn")
        if scene in ["pendulum", "friction", "galton", "pachinko"]:
            page.locator("#customControls input").first.press("ArrowRight")
        if scene in large + ["suspension", "fabric", "ships", "sluice", "rover"]:
            click("#customControls button:first-of-type")
            page.wait_for_function("Number(document.getElementById('timeline').max) >= 6")
            click("#pauseBtn")
            page.locator("#timeline").press("ArrowLeft")
            assert page.locator("#returnLive").is_visible()
            click("#stepOnceBtn")
        if scene in ["bridge","quake","collision","projectile"]:
            page.locator("#customControls input").first.press("ArrowRight")
            assert page.locator("#measureTrial").is_visible()
            assert "scene=" + scene in page.locator("#measureTrial").get_attribute("href")
        if scene == "articulation":
            page.locator("#j2Slider").press("ArrowRight")
            assert page.locator("[data-mode=manual]").get_attribute("aria-pressed") == "true"
        if scene == "orbital":
            assert page.locator("#gravSlider").input_value() == "0"
            click("#injectOrbitBtn")
            assert "60" in page.locator("#mActors").inner_text()
        click("#stepOnceBtn")
        assert not errors, errors
    print("all scenes passed", flush=True)
    labs = {
        "micro": ["sieve", "settling", "deflector"],
        "bench": ["breakshot", "beats", "loop"],
        "engineering": ["rockfall", "damper", "launch"],
        "celestial": ["binary", "transfer", "flyby"],
    }
    for mode, ids in labs.items():
        click("[data-lab-mode=" + mode + "]")
        assert page.locator("#stage").get_attribute("data-experiment") == ids[0]
        for scene in ids:
            click("[data-scene=" + scene + "]")
            page.wait_for_function("Number(document.getElementById('timeline').max) >= 3")
            click("#pauseBtn")
            assert page.locator("#stage").get_attribute("data-domain") == mode
            assert page.locator("#physicalTime").inner_text().startswith("t =")
            assert page.locator("#gravSlider").is_hidden() == (mode == "celestial")
            page.locator("#timeline").press("ArrowLeft")
            assert page.locator("#returnLive").is_visible()
            assert page.locator("#readout").inner_text()
            click("#stepOnceBtn")
            assert page.locator("#returnLive").is_hidden(), scene
            slider = page.locator("#customControls input").first
            old = slider.input_value()
            slider.press("ArrowRight")
            assert slider.input_value() != old, (scene, old, slider.input_value(), slider.is_disabled(), errors)
            click("#stepOnceBtn")
            snap = json.loads(export("#exportJsonBtn"))
            samples = list(csv.DictReader(io.StringIO(export("#csv").decode())))
            last = samples[-1]
            assert snap["scale"]["mode"] == mode == last["scale_mode"]
            assert abs(float(last["sim_time_s"]) - snap["simTimeSec"]) < 1e-6
            assert set(snap["measurements"]).issubset(last.keys())
            assert "NaN" not in page.locator("#scopeLegend").inner_text()
            assert not errors, errors
    click("#allScenes")
    assert page.locator("[data-scene]:visible").count() == 36
    click("[data-scene=stack]")
    print("four modes, twelve interactive labs, replay and scaled exports passed", flush=True)
    page.set_viewport_size({"width": 390, "height": 844})
    click("#mobileStart")
    click("#scenes")
    click("[data-scene=galton]")
    click("#settings")
    assert page.locator("#customControls button").is_visible()
    click("#closeDock")
    assert page.locator("#controlDock").is_hidden()
    page.goto(url + "#friction?solver=PGS&c0=37&c1=2.1&speed=0.25&grav=-1.62")
    click("#settings")
    assert page.locator("#customControls input").first.input_value() == "37"
    assert page.locator("#gravSlider").input_value() == "-1.62"
    assert page.locator("#speed").input_value() == "0.25"
    assert page.locator("[data-solver=PGS]").get_attribute("aria-pressed") == "true"
    click("#closeDock")
    page.context.grant_permissions(["clipboard-write","clipboard-read"])
    click("#export")
    click("#copySetup")
    page.wait_for_selector(".toast")
    link = page.evaluate("navigator.clipboard.readText()")
    assert "#friction?" in link and "c0=37" in link and "solver=PGS" in link
    assert page.evaluate("document.documentElement.scrollWidth") == 390
    assert not errors, errors
    print("mobile drawers and offline asset loading passed")
    page.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=ROOT)) as server, sync_playwright() as p:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            chrome = os.environ.get("CHROMIUM") or shutil.which("chromium")
            browser = p.chromium.launch(executable_path=chrome, args=["--enable-unsafe-swiftshader"])
            exercise(browser, f"http://127.0.0.1:{server.server_port}/")
            browser.close()
        finally:
            server.shutdown()
