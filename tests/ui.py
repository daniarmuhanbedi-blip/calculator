"""Optional browser test. Reads only the static files in this checkout."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "artifacts"


def run(page):
    errors, external = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: external.append(req.url) if req.url.startswith("http") else None)
    page.goto((ROOT / "index.html").as_uri())
    find = page.locator
    expect(find("#roots strong")).to_have_text(["−1", "0", "1"])
    expect(find("#plot .root")).to_have_count(3)
    expect(find("#compareText")).to_contain_text("0 из 3")

    def capture(name):
        page.mouse.move(1, 1)
        page.screenshot(path=OUT / f"{name}.png", full_page=True, animations="disabled")

    capture("start")
    original = find(".curve").get_attribute("d")
    find("#in").click()
    assert original != find(".curve").get_attribute("d")
    find("#fit").click()
    assert original == find(".curve").get_attribute("d")
    find("#plot").press("ArrowLeft")
    assert original != find(".curve").get_attribute("d")
    find("#fit").click()
    find("#presets button").nth(1).click()
    expect(find("#roots strong")).to_have_text(["−2", "1"])
    expect(find("#roots")).to_contain_text("кратность 2")
    capture("touch")
    find("#explain").click()
    expect(find("#walk")).to_be_hidden()
    page.keyboard.press("Escape")
    find("#presets button").nth(2).click()
    find("#explain").click()
    expect(find("#walk")).to_be_visible()
    find("#step").press("End")
    expect(find("#reason")).to_contain_text("Готово")
    find("#close").click()
    find("[data-lang=en]").click()
    expect(find("h1")).to_have_text("Equation roots")
    find("#reset").click()
    capture("english")
    find("#explain").click()
    expect(find("#choices button")).to_have_count(3)
    find("#choices button").last.click()
    find("#step").press("ArrowRight")
    expect(find("#stepText")).to_contain_text("Step 2")
    capture("trace")
    find("#close").click()
    for field in find("input[type=number]").all():
        field.fill("0")
        field.press("Tab")
    expect(find("#roots")).to_have_text("All real numbers")
    find("#range-d").press("ArrowUp")
    expect(find("#roots")).to_have_text("No real roots")
    find("[data-lang=ru]").click()
    find("#reset").click()
    for width in (1024, 800, 390, 320):
        page.set_viewport_size({"width": width, "height": 844})
        expect(find("#plot .root")).to_have_count(3)
        if width == 390:
            capture("mobile")
        for preset in find("#presets button").all():
            preset.click()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        find("#reset").click()
    assert not external, external
    assert not errors, errors
    print("Local HTML, plots, controls, languages and small screens passed.")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
        page = browser.new_page(viewport={"width": 1340, "height": 900}, reduced_motion="reduce")
        try:
            run(page)
        finally:
            browser.close()
