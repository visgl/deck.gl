"""
Support serializing objects into JSON
"""

import json
import math

import numpy as np

from pydeck.types.base import PydeckType

# Attributes to ignore during JSON serialization
IGNORE_KEYS = [
    "mapbox_key",
    "google_maps_key",
    "deck_widget",
    "binary_data_sets",
    "_binary_data",
    "_tooltip",
    "_kwargs",
    "_show_error",
]


def to_camel_case(snake_case):
    """Makes a snake case string into a camel case one

    Parameters
    -----------
    snake_case : str
        Snake-cased string (e.g., "snake_cased") to be converted to camel-case (e.g., "camelCase")

    Returns
    -------
    str
        Camel-cased (e.g., "camelCased") version of input string
    """
    output_str = ""
    should_upper_case = False
    for i, c in enumerate(snake_case):
        if c == "_" and i != 0:
            should_upper_case = True
            continue
        output_str = output_str + c.upper() if should_upper_case else output_str + c
        should_upper_case = False
    return output_str


def lower_first_letter(s):
    return s[:1].lower() + s[1:] if s else ""


def camel_and_lower(w):
    return lower_first_letter(to_camel_case(w))


def lower_camel_case_keys(attrs):
    """Makes all the keys in a dictionary camel-cased and lower-case

    Parameters
    ----------
    attrs : dict
        Dictionary for which all the keys should be converted to camel-case
    """
    for snake_key in list(attrs.keys()):
        if "_" not in snake_key:
            continue
        if snake_key == "_data":
            camel_key = "data"
        else:
            camel_key = camel_and_lower(snake_key)
        attrs[camel_key] = attrs.pop(snake_key)


def _clean_json_value(value):
    """Make a value from ``tolist()`` valid JSON.

    NaN and +/-Infinity become None (``null``), since JSON.parse rejects them.
    NumPy scalars that ``tolist()`` leaves as-is (e.g. ``np.longdouble``) become
    plain Python numbers, so ``json.dumps`` doesn't call the default hook forever.
    """
    if isinstance(value, (list, tuple)):
        return [_clean_json_value(v) for v in value]
    if isinstance(value, dict):
        return {k: _clean_json_value(v) for k, v in value.items()}
    if isinstance(value, np.generic):
        # np.timedelta64 subclasses np.signedinteger, so check dates and durations first
        if isinstance(value, (np.datetime64, np.timedelta64)):
            return str(value)
        if isinstance(value, np.bool_):
            value = bool(value)
        elif isinstance(value, np.integer):
            value = int(value)
        elif isinstance(value, np.floating):
            value = float(value)
        else:
            return str(value)
    if isinstance(value, float) and not math.isfinite(value):
        return None
    return value


def _numpy_to_json_value(o):
    """Turn a NumPy array or scalar into plain JSON-friendly Python values"""
    # Keep dates and durations as strings, like before NumPy values were converted
    if o.dtype.kind in "mM":
        return o.astype(str).tolist() if isinstance(o, np.ndarray) else str(o)
    return _clean_json_value(o.tolist())


def default_serialize(o, remap_function=lower_camel_case_keys):
    """Default method for rendering JSON from a dictionary"""
    if issubclass(type(o), PydeckType):
        return repr(o)

    # NumPy arrays and scalars (np.int64, np.float32, np.bool_, ...) become plain Python values
    if isinstance(o, (np.ndarray, np.generic)):
        return _numpy_to_json_value(o)

    # Handle objects without __dict__ (e.g., pandas 3.x DataFrames if detection fails)
    try:
        attrs = vars(o)
    except TypeError:
        if hasattr(o, "to_dict") and callable(getattr(o, "to_dict", None)):
            try:
                return o.to_dict(orient="records")
            except (TypeError, ValueError):
                pass
        return str(o)

    attrs = {k: v for k, v in attrs.items() if v is not None}
    for ignore_attr in IGNORE_KEYS:
        if ignore_attr in attrs:
            del attrs[ignore_attr]
    if remap_function:
        remap_function(attrs)
    return attrs


def _replace_non_finite_numpy_floats(value):
    """Replace non-finite NumPy float scalars in nested dicts, lists and tuples with None

    Only containers that hold such a value are rebuilt. Everything else is returned as-is, so
    data rows aren't copied when the non-finite value is a plain Python float.
    """
    if isinstance(value, np.floating):
        return value if math.isfinite(value) else None
    if isinstance(value, dict):
        changed = {}
        for k, v in value.items():
            new = _replace_non_finite_numpy_floats(v)
            if new is not v:
                changed[k] = new
        return {**value, **changed} if changed else value
    if isinstance(value, (list, tuple)):
        changed = {}
        for i, v in enumerate(value):
            new = _replace_non_finite_numpy_floats(v)
            if new is not v:
                changed[i] = new
        return [changed.get(i, v) for i, v in enumerate(value)] if changed else value
    return value


def _serialize_non_finite_numpy_floats_as_null(o):
    return _replace_non_finite_numpy_floats(default_serialize(o))


def serialize(serializable, compact=False):
    """Takes a serializable object and JSONifies it"""
    options = dict(
        sort_keys=True,
        indent=None if compact else 2,
        separators=(",", ":") if compact else None,
    )
    try:
        return json.dumps(serializable, default=default_serialize, allow_nan=False, **options)
    except ValueError:
        # np.float64 subclasses float, so json.dumps writes NaN/Infinity for it without calling
        # default_serialize. Only when the fast pass hits a non-finite float, encode again and
        # turn those NumPy floats into null. Plain Python floats keep the old output.
        return json.dumps(
            _replace_non_finite_numpy_floats(serializable),
            default=_serialize_non_finite_numpy_floats_as_null,
            **options,
        )


class JSONMixin(object):
    def __repr__(self):
        """
        Override of string representation method to return a JSON-ified version of the
        Deck object.
        """
        return serialize(self)

    def to_json(self):
        """
        Return a JSON-ified version of the Deck object.
        """
        return serialize(self)
