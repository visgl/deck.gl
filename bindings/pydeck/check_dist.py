"""Refuse to publish a pydeck wheel or sdist that holds an API key or token.

pydeck writes the GoogleMapsAPIKey and MapboxAccessToken environment variables into the HTML it
renders. The sdist packs whatever sits under examples/ and tests/, so a page rendered locally during
development can carry a key to PyPI. `make publish-pypi` and `make publish-test-pypi` run this on
dist/* before uploading.

    python check_dist.py dist/*
"""

import re
import sys
import tarfile
import zipfile

KEY_PATTERN = re.compile(rb"AIza[0-9A-Za-z_-]{30,}|[ps]k\.ey[0-9A-Za-z_.-]{30,}")


def read_members(archive_path):
    """Yield (name, bytes) for every file in a wheel or sdist."""
    if archive_path.endswith(".whl"):
        with zipfile.ZipFile(archive_path) as archive:
            for name in archive.namelist():
                yield name, archive.read(name)
    else:
        with tarfile.open(archive_path) as archive:
            for member in archive.getmembers():
                if member.isfile():
                    yield member.name, archive.extractfile(member).read()


def find_keys(archive_path):
    """Return the names of files in the archive that contain something shaped like a key."""
    return [name for name, data in read_members(archive_path) if KEY_PATTERN.search(data)]


def main(archive_paths):
    if not archive_paths:
        print("usage: python check_dist.py dist/*")
        return 2
    failed = False
    for archive_path in archive_paths:
        names = find_keys(archive_path)
        if names:
            failed = True
            print("{} contains an API key or token in: {}".format(archive_path, ", ".join(names)))
        else:
            print("{}: no API keys or tokens".format(archive_path))
    if failed:
        print("Not publishing. Delete the files above, rebuild and run this again.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
