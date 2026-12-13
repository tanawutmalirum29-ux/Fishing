"""Start gameplay suites with the same saved choice as a returning guest."""


def guest_context(browser, origin, **options):
    return browser.new_context(storage_state={
        "cookies": [],
        "origins": [{"origin": origin.rstrip("/"), "localStorage": [
            {"name": "club.saveMode", "value": "guest"}
        ]}]
    }, **options)
