"""soillab - analysis and reporting of soil laboratory and field test results."""

from .analysis import ProjectResults, SampleResults, analyse_dataset
from .io import DataError, load_dataset, write_template

__version__ = "0.2.0"

__all__ = [
    "DataError",
    "ProjectResults",
    "SampleResults",
    "analyse_dataset",
    "load_dataset",
    "write_template",
    "__version__",
]
