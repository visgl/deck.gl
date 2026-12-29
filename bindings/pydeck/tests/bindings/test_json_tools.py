import json

import numpy as np
import pytest

from pydeck import Layer, ViewState
from pydeck.bindings.json_tools import _replace_non_finite_numpy_floats, serialize


def test_serialize_numpy_scalars():
    actual = json.loads(
        serialize(
            {
                "int": np.int64(2),
                "float": np.float32(0.5),
                "bool": np.bool_(True),
            }
        )
    )
    assert actual == {"int": 2, "float": 0.5, "bool": True}
    assert isinstance(actual["int"], int)
    assert isinstance(actual["bool"], bool)


def test_serialize_numpy_arrays():
    actual = json.loads(serialize({"path": np.array([[0, 0], [1.5, 1]]), "color": np.array([255, 0, 0])}))
    assert actual == {"path": [[0, 0], [1.5, 1]], "color": [255, 0, 0]}


def test_layer_with_numpy_values():
    layer = Layer(
        "PathLayer",
        id="numpy-layer",
        data=[{"path": np.array([[0, 0], [1, 1]])}],
        get_path="path",
        get_color=np.array([255, 0, 0]),
        width_min_pixels=np.int64(2),
        pickable=np.bool_(True),
    )
    actual = json.loads(layer.to_json())
    assert actual["data"] == [{"path": [[0, 0], [1, 1]]}]
    assert actual["getColor"] == [255, 0, 0]
    assert actual["widthMinPixels"] == 2
    assert actual["pickable"] is True


def test_view_state_with_numpy_values():
    actual = json.loads(ViewState(latitude=np.float32(-6.25), longitude=106.75, zoom=np.int64(10)).to_json())
    assert actual == {"latitude": -6.25, "longitude": 106.75, "zoom": 10}


def test_serialize_numpy_non_finite_values_as_null():
    output = serialize(
        {
            "array": np.array([1.0, np.nan, -np.inf]),
            "scalar": np.float32(np.inf),
            "nested": np.array([[np.nan, 2.0]]),
            "float64_nan": np.float64("nan"),
            "float64_inf": np.float64("inf"),
            "float64_rows": [{"x": np.float64("-inf"), "y": (np.float64(1.5),)}],
            "object_array": np.array([{"x": np.nan}], dtype=object),
        }
    )
    # Must be valid JSON for JSON.parse, so no bare NaN/Infinity
    actual = json.loads(output, parse_constant=lambda c: pytest.fail(f"invalid JSON constant {c}"))
    assert actual == {
        "array": [1.0, None, None],
        "scalar": None,
        "nested": [[None, 2.0]],
        "float64_nan": None,
        "float64_inf": None,
        "float64_rows": [{"x": None, "y": [1.5]}],
        "object_array": [{"x": None}],
    }


def test_layer_with_non_finite_numpy_float64_data():
    layer = Layer("ScatterplotLayer", data=[{"radius": np.float64("nan"), "x": np.float64(2.0)}], get_radius="radius")
    actual = json.loads(layer.to_json(), parse_constant=lambda c: pytest.fail(f"invalid JSON constant {c}"))
    assert actual["data"] == [{"radius": None, "x": 2.0}]


def test_serialize_python_float_nan_unchanged():
    # Only NumPy values are rewritten; plain Python floats keep json.dumps' output
    assert serialize({"x": float("nan")}, compact=True) == '{"x":NaN}'


def test_non_finite_fallback_does_not_copy_unaffected_rows():
    # A plain Python NaN also triggers the second encode, which shouldn't recopy the data
    rows = [{"x": float("nan"), "position": [1.0, 2.0]}, {"x": np.float64(1.0), "position": (3.0, 4.0)}]
    assert _replace_non_finite_numpy_floats(rows) is rows

    bad_row = {"x": np.float64("nan"), "position": [5.0, 6.0]}
    actual = _replace_non_finite_numpy_floats(rows + [bad_row])
    assert actual[0] is rows[0]
    assert actual[1] is rows[1]
    assert actual[2] == {"x": None, "position": [5.0, 6.0]}
    assert actual[2]["position"] is bad_row["position"]
    # The caller's data is left alone
    assert np.isnan(bad_row["x"])


def test_serialize_numpy_longdouble():
    actual = json.loads(
        serialize(
            {
                "scalar": np.longdouble("1.25"),
                "array": np.array([[0.5, 1.5]], dtype=np.longdouble),
            }
        )
    )
    assert actual == {"scalar": 1.25, "array": [[0.5, 1.5]]}


def test_serialize_numpy_datetimes_as_strings():
    actual = json.loads(
        serialize(
            {
                "time": np.datetime64("2026-01-02T03:04:05.123456789", "ns"),
                "times": np.array(["2026-01-02T03:04:05.123456789"], dtype="datetime64[ns]"),
                "duration": np.timedelta64(90, "s"),
            }
        )
    )
    assert actual == {
        "time": "2026-01-02T03:04:05.123456789",
        "times": ["2026-01-02T03:04:05.123456789"],
        "duration": "90 seconds",
    }


def test_serialize_numpy_object_array_with_datetimes():
    values = np.array([np.timedelta64(90, "s"), np.datetime64("2026-01-02"), 1], dtype=object)
    actual = json.loads(serialize({"values": values}))
    assert actual == {"values": ["90 seconds", "2026-01-02", 1]}
