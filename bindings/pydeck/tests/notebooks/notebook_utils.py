import subprocess
import os
import sys


def nbconvert(notebook_path, output_dir):
    """Execute a notebook and write its HTML to output_dir, never next to the notebook in examples/."""
    if not os.path.exists(notebook_path):
        raise Exception("Invalid path %s" % notebook_path)
    CMD = [
        sys.executable,
        "-m",
        "jupyter",
        "nbconvert",
        "--to=html",
        "--ExecutePreprocessor.timeout=600",
        "--ExecutePreprocessor.kernel_name=python3",
        "--ExecutePreprocessor.store_widget_state=True",
        "--execute",
        "--output-dir",
        str(output_dir),
        notebook_path,
    ]
    status = subprocess.check_call(CMD)
    return status == 0
