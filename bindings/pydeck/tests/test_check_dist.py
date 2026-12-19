import io
import tarfile
import zipfile

from check_dist import find_keys, main

# Shaped like real keys, not real keys
FAKE_GOOGLE_KEY = "AIza" + "X" * 35
FAKE_MAPBOX_TOKEN = "pk.ey" + "X" * 60


def write_sdist(path, files):
    with tarfile.open(path, "w:gz") as archive:
        for name, text in files.items():
            data = text.encode()
            info = tarfile.TarInfo(name)
            info.size = len(data)
            archive.addfile(info, io.BytesIO(data))


def write_wheel(path, files):
    with zipfile.ZipFile(path, "w") as archive:
        for name, text in files.items():
            archive.writestr(name, text)


def test_find_keys_in_sdist(tmp_path):
    sdist = str(tmp_path / "pydeck-0.0.0.tar.gz")
    write_sdist(
        sdist,
        {
            "pydeck-0.0.0/examples/map.py": "import pydeck",
            "pydeck-0.0.0/examples/map.html": 'google_maps_key="{}"'.format(FAKE_GOOGLE_KEY),
        },
    )
    assert find_keys(sdist) == ["pydeck-0.0.0/examples/map.html"]
    assert main([sdist]) == 1


def test_find_keys_in_wheel(tmp_path):
    wheel = str(tmp_path / "pydeck-0.0.0-py2.py3-none-any.whl")
    write_wheel(wheel, {"pydeck/page.html": 'mapbox_key="{}"'.format(FAKE_MAPBOX_TOKEN)})
    assert find_keys(wheel) == ["pydeck/page.html"]


def test_clean_archives_pass(tmp_path):
    sdist = str(tmp_path / "pydeck-0.0.0.tar.gz")
    wheel = str(tmp_path / "pydeck-0.0.0-py2.py3-none-any.whl")
    write_sdist(sdist, {"pydeck-0.0.0/pydeck/__init__.py": 'api_keys = {"google_maps": None}'})
    write_wheel(wheel, {"pydeck/__init__.py": 'api_keys = {"google_maps": None}'})
    assert find_keys(sdist) == []
    assert find_keys(wheel) == []
    assert main([sdist, wheel]) == 0
