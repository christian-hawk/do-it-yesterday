"""XLS to Markdown utility functions."""

import io
from typing import Optional

import pandas as pd


def read_excel_file(file_bytes: bytes) -> pd.ExcelFile:
    """Read Excel file from bytes.

    Args:
        file_bytes: Excel file content as bytes

    Returns:
        pd.ExcelFile: ExcelFile object
    """
    return pd.ExcelFile(io.BytesIO(file_bytes))


def get_first_sheet_dataframe(excel_file: pd.ExcelFile) -> pd.DataFrame:
    """Get first sheet as DataFrame without header.

    Args:
        excel_file: ExcelFile object

    Returns:
        pd.DataFrame: DataFrame without header
    """
    first_sheet_name = excel_file.sheet_names[0]
    return pd.read_excel(excel_file, first_sheet_name, header=None)


def calculate_row_score(row: pd.Series, next_row: Optional[pd.Series] = None) -> float:
    """
    Calculates heuristic score to identify if the row is a header.

    Criteria:
    - Preference for filled rows (non_null)
    - Preference for text (string) vs numbers
    - Preference for unique values
    - Bonus if the row is more filled than the next one (visual hierarchy)
    """
    weight_non_null = 2.0
    weight_string = 1.5
    weight_unique = 1.0
    weight_numeric = -0.5
    weight_consistency = 3.0

    # Remove NaNs for type analysis and uniqueness
    row_clean = row.dropna()

    non_null_count = len(row_clean)
    unique_count = row_clean.nunique()

    # Assumes 'row_clean' contains relevant values.
    string_count = row_clean.map(lambda x: isinstance(x, str)).sum()
    numeric_count = row_clean.map(lambda x: isinstance(x, (int, float))).sum()

    consistency_bonus = 0
    if next_row is not None:
        next_row_non_null = next_row.notna().sum()
        if non_null_count > next_row_non_null:
            consistency_bonus = 1

    score = (
        (non_null_count * weight_non_null) +
        (string_count * weight_string) +
        (unique_count * weight_unique) +
        (numeric_count * weight_numeric) +
        (consistency_bonus * weight_consistency)
    )

    return float(score)


def detect_header_row(df_raw: pd.DataFrame, max_rows_to_check: int = 20) -> int:
    """Detect header row in DataFrame."""
    if len(df_raw) == 0:
        return 0

    total_rows = len(df_raw)
    rows_to_analyze = min(max_rows_to_check, total_rows)
    scores = []

    for idx in range(rows_to_analyze):
        row = df_raw.iloc[idx]
        # Check if next row exists to validate hierarchy
        next_row = df_raw.iloc[idx + 1] if idx + 1 < total_rows else None

        score = calculate_row_score(row, next_row)
        scores.append((idx, score))

    if scores:
        best_row = max(scores, key=lambda x: x[1])
        return best_row[0]

    return 0


def read_dataframe_with_header(excel_file, sheet_name, header_row_index):
    return pd.read_excel(excel_file, sheet_name, header=header_row_index)


def extract_pre_header(df: pd.DataFrame, header_row: int) -> pd.DataFrame:
    df_preheader = df.iloc[:header_row, :]
    df_preheader = df_preheader.applymap(lambda x: x.strip() if isinstance(x, str) else x)
    df_preheader = df_preheader.replace(r'^\s*$', pd.NA, regex=True)
    df_preheader = df_preheader.dropna(axis=1, how='all')
    df_preheader = df_preheader.dropna(axis=0, how='all')
    df_preheader = df_preheader.fillna("")

    return df_preheader

def dataframe_to_markdown_table(df):
    return df.to_markdown(index=False)


def build_markdown_result(pre_header_markdown, table_markdown):
    return pre_header_markdown + "\n---\n---\n" + table_markdown
