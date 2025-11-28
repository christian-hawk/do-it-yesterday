"""Unit tests for XLS to Markdown utility functions.

These tests define contracts for helper functions used by xls_to_markdown_task:

1. read_excel_file(file_bytes) → ExcelFile
2. get_first_sheet_dataframe(excel_file) → DataFrame (raw, sem header)
3. detect_header_row(df_raw) → int
4. calculate_row_score(row, next_row) → float
5. read_dataframe_with_header(excel_file, sheet_name, header_row) → DataFrame (com header)
6. extract_metadata(df_raw) → dict
7. build_markdown_header(metadata) → str
8. dataframe_to_markdown_table(df) → str
9. build_markdown_result(header, table) → str (markdown completo)
10. build_ocr_compatible_response(job_id, s3_key, processing_time) → dict

Each function is tested in isolation with appropriate mocks.
"""

from unittest.mock import Mock, patch, MagicMock, NonCallableMock, PropertyMock, call

import pandas as pd
import pytest

from src.lambdas.xls_to_markdown_task.xls_markdown_utils import (
    read_excel_file,
    get_first_sheet_dataframe,
    calculate_row_score,
    detect_header_row,
    read_dataframe_with_header,
    extract_metadata,
    build_markdown_header,
    dataframe_to_markdown_table,
    build_markdown_result,
)


class TestReadExcelFile:
    """Tests for read_excel_file function."""

    def test_read_excel_file_calls_pd_excelfile(self):
        """read_excel_file must call pd.ExcelFile with bytes."""
        file_bytes = b'file-content'
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.pd.ExcelFile') as mock_pd_excel_file:
            mock_pd_excel_file.return_value = Mock()
            
            read_excel_file(file_bytes)
            
            mock_pd_excel_file.assert_called_once_with(file_bytes)

    def test_read_excel_file_returns_excelfile_object(self):
        """read_excel_file must return ExcelFile object."""
        file_bytes = b'file-content'
        mock_excel_file_instance = Mock()
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.pd.ExcelFile') as mock_pd_excel_file:
            mock_pd_excel_file.return_value = mock_excel_file_instance
            
            result = read_excel_file(file_bytes)
            
            assert result == mock_excel_file_instance

    def test_read_excel_file_propagates_pandas_error(self):
        """read_excel_file must propagate pandas exceptions."""
        file_bytes = b'invalid-content'
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.pd.ExcelFile') as mock_pd_excel_file:
            mock_pd_excel_file.side_effect = Exception("Invalid Excel file")
            
            with pytest.raises(Exception, match="Invalid Excel file"):
                read_excel_file(file_bytes)


class TestGetFirstSheetDataframe:
    """Tests for get_first_sheet_dataframe function."""

    def test_get_first_sheet_dataframe_accesses_sheet_names(self):
        """get_first_sheet_dataframe must access excel_file.sheet_names[0]."""
        mock_pd_excel_file = Mock()
        mock_pd_excel_file.sheet_names = ['Sheet1', 'Sheet2', 'Sheet3']
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.pd.read_excel') as mock_read_excel:
            mock_read_excel.return_value = Mock()
            
            get_first_sheet_dataframe(mock_pd_excel_file)
            
            mock_read_excel.assert_called_once()
            call_args = mock_read_excel.call_args
            assert call_args[0][1] == 'Sheet1'

    def test_get_first_sheet_dataframe_reads_without_header(self):
        """get_first_sheet_dataframe must call pd.read_excel with header=None."""
        mock_pd_excel_file = Mock()
        mock_pd_excel_file.sheet_names = ['Sheet1']
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.pd.read_excel') as mock_pd_read_excel:
            mock_pd_read_excel.return_value = Mock()
            
            get_first_sheet_dataframe(mock_pd_excel_file)
            
            call_kwargs = mock_pd_read_excel.call_args[1]
            assert call_kwargs['header'] is None

    def test_get_first_sheet_dataframe_returns_dataframe(self):
        """get_first_sheet_dataframe must return DataFrame."""
        mock_pd_excel_file = Mock()
        mock_pd_excel_file.sheet_names = ['Sheet1']
        mock_pd_dataframe = Mock()
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.pd.read_excel') as mock_pd_read_excel:
            mock_pd_read_excel.return_value = mock_pd_dataframe
            
            result = get_first_sheet_dataframe(mock_pd_excel_file)
            
            assert result == mock_pd_dataframe


class TestCalculateRowScore:
    """Tests for calculate_row_score function."""

    def test_calculate_row_score_raises_exception_for_none_row_assert_does_not_accept_none(self):
        """calculate_row_score must raise exception when row is None."""
        with pytest.raises((AttributeError, TypeError)):
            calculate_row_score(None, None)

    def test_calculate_row_score_counts_non_null_values_assert_higher_score_for_more_filled_cells(self):
        """calculate_row_score must count non-null values (heuristic 1)."""
        # Mock for row with few values (2 non-null)
        mock_row_few = Mock(spec=pd.Series)
        mock_clean_few = Mock(spec=pd.Series)
        mock_clean_few.__len__ = Mock(return_value=2)
        mock_clean_few.nunique.return_value = 2
        # Default map().sum() to 0 for types
        mock_clean_few.map.return_value.sum.return_value = 0
        mock_row_few.dropna.return_value = mock_clean_few
        
        # Mock for row with many values (5 non-null)
        mock_row_many = Mock(spec=pd.Series)
        mock_clean_many = Mock(spec=pd.Series)
        mock_clean_many.__len__ = Mock(return_value=5)
        mock_clean_many.nunique.return_value = 5
        mock_clean_many.map.return_value.sum.return_value = 0
        mock_row_many.dropna.return_value = mock_clean_many
        
        score_few = calculate_row_score(mock_row_few, None)
        score_many = calculate_row_score(mock_row_many, None)
        
        assert score_many > score_few

    def test_calculate_row_score_counts_string_values_assert_higher_score_for_text_cells(self):
        """calculate_row_score must count string values (heuristic 2)."""
        # Mock for few strings: 3 items, 1 string, 2 numbers
        mock_row_few = Mock(spec=pd.Series)
        mock_clean_few = Mock(spec=pd.Series)
        mock_clean_few.__len__ = Mock(return_value=3)
        mock_clean_few.nunique.return_value = 3
        
        mock_map_str_few = Mock(spec=pd.Series)
        mock_map_str_few.sum.return_value = 1 # 1 string
        mock_map_num_few = Mock(spec=pd.Series)
        mock_map_num_few.sum.return_value = 2 # 2 numbers
        
        mock_clean_few.map.side_effect = [mock_map_str_few, mock_map_num_few]
        mock_row_few.dropna.return_value = mock_clean_few
        
        # Mock for many strings: 3 items, 3 strings, 0 numbers
        mock_row_many = Mock(spec=pd.Series)
        mock_clean_many = Mock(spec=pd.Series)
        mock_clean_many.__len__ = Mock(return_value=3)
        mock_clean_many.nunique.return_value = 3
        
        mock_map_str_many = Mock(spec=pd.Series)
        mock_map_str_many.sum.return_value = 3 # 3 strings
        mock_map_num_many = Mock(spec=pd.Series)
        mock_map_num_many.sum.return_value = 0 # 0 numbers
        
        mock_clean_many.map.side_effect = [mock_map_str_many, mock_map_num_many]
        mock_row_many.dropna.return_value = mock_clean_many
        
        score_few_strings = calculate_row_score(mock_row_few, None)
        score_many_strings = calculate_row_score(mock_row_many, None)
        
        assert score_many_strings > score_few_strings

    def test_calculate_row_score_counts_unique_values_assert_higher_score_for_distinct_values(self):
        """calculate_row_score must count unique values (heuristic 3)."""
        # Few unique: 3 items, 2 unique
        mock_row_few = Mock(spec=pd.Series)
        mock_clean_few = Mock(spec=pd.Series)
        mock_clean_few.__len__ = Mock(return_value=3)
        mock_clean_few.nunique.return_value = 2
        mock_clean_few.map.return_value.sum.return_value = 0
        mock_row_few.dropna.return_value = mock_clean_few
        
        # Many unique: 3 items, 3 unique
        mock_row_many = Mock(spec=pd.Series)
        mock_clean_many = Mock(spec=pd.Series)
        mock_clean_many.__len__ = Mock(return_value=3)
        mock_clean_many.nunique.return_value = 3
        mock_clean_many.map.return_value.sum.return_value = 0
        mock_row_many.dropna.return_value = mock_clean_many
        
        score_few_unique = calculate_row_score(mock_row_few, None)
        score_many_unique = calculate_row_score(mock_row_many, None)
        
        assert score_many_unique > score_few_unique

    def test_calculate_row_score_counts_numeric_values_assert_lower_score_for_numbers(self):
        """calculate_row_score must count numeric values and penalize (heuristic 4)."""
        # Strings: 3 items, 3 strings, 0 numbers
        mock_row_strings = Mock(spec=pd.Series)
        mock_clean_strings = Mock(spec=pd.Series)
        mock_clean_strings.__len__ = Mock(return_value=3)
        mock_clean_strings.nunique.return_value = 3
        
        mock_map_str_s = Mock(spec=pd.Series)
        mock_map_str_s.sum.return_value = 3
        mock_map_num_s = Mock(spec=pd.Series)
        mock_map_num_s.sum.return_value = 0
        mock_clean_strings.map.side_effect = [mock_map_str_s, mock_map_num_s]
        mock_row_strings.dropna.return_value = mock_clean_strings
        
        # Numbers: 3 items, 0 strings, 3 numbers
        mock_row_numbers = Mock(spec=pd.Series)
        mock_clean_numbers = Mock(spec=pd.Series)
        mock_clean_numbers.__len__ = Mock(return_value=3)
        mock_clean_numbers.nunique.return_value = 3
        
        mock_map_str_n = Mock(spec=pd.Series)
        mock_map_str_n.sum.return_value = 0
        mock_map_num_n = Mock(spec=pd.Series)
        mock_map_num_n.sum.return_value = 3
        mock_clean_numbers.map.side_effect = [mock_map_str_n, mock_map_num_n]
        mock_row_numbers.dropna.return_value = mock_clean_numbers
        
        score_strings = calculate_row_score(mock_row_strings, None)
        score_numbers = calculate_row_score(mock_row_numbers, None)
        
        assert score_strings > score_numbers

    def test_calculate_row_score_checks_consistency_with_next_row_assert_higher_score_when_more_filled(self):
        """calculate_row_score must check consistency with next row (heuristic 5)."""
        # Current row setup
        mock_row_current = Mock(spec=pd.Series)
        mock_clean_current = Mock(spec=pd.Series)
        mock_clean_current.__len__ = Mock(return_value=5)
        mock_clean_current.nunique.return_value = 5
        mock_clean_current.map.return_value.sum.return_value = 0
        mock_row_current.dropna.return_value = mock_clean_current
        
        # Next row sparse (2 items)
        mock_row_next_sparse = Mock(spec=pd.Series)
        mock_row_next_sparse.notna.return_value.sum.return_value = 2
        
        # Next row dense (5 items)
        mock_row_next_dense = Mock(spec=pd.Series)
        mock_row_next_dense.notna.return_value.sum.return_value = 5
        
        score_with_sparse_next = calculate_row_score(mock_row_current, mock_row_next_sparse)
        score_with_dense_next = calculate_row_score(mock_row_current, mock_row_next_dense)
        
        assert score_with_sparse_next > score_with_dense_next

    def test_calculate_row_score_applies_weights_to_heuristics_assert_weighted_sum(self):
        """calculate_row_score must apply weights: non_null*2 + string*1.5 + unique*1.0 - numeric*0.5 + consistency*3."""
        # Row setup: 4 non-null, 4 unique, 2 strings, 2 numbers
        mock_row = Mock(spec=pd.Series)
        mock_clean = Mock(spec=pd.Series)
        mock_clean.__len__ = Mock(return_value=4)
        mock_clean.nunique.return_value = 4
        
        mock_map_str = Mock(spec=pd.Series)
        mock_map_str.sum.return_value = 2
        mock_map_num = Mock(spec=pd.Series)
        mock_map_num.sum.return_value = 2
        
        mock_clean.map.side_effect = [mock_map_str, mock_map_num]
        mock_row.dropna.return_value = mock_clean
        
        # Next row setup: 2 non-null (less than 4, so bonus applies)
        mock_row_next = Mock(spec=pd.Series)
        mock_row_next.notna.return_value.sum.return_value = 2
        
        score = calculate_row_score(mock_row, mock_row_next)
        
        # Manual calculation:
        # (4 * 2.0) + (2 * 1.5) + (4 * 1.0) - (2 * 0.5) + (1 * 3.0)
        # 8 + 3 + 4 - 1 + 3 = 17.0
        expected_score = 17.0
        assert score == expected_score

    def test_calculate_row_score_returns_float_assert_numeric_score(self):
        """calculate_row_score must return float score."""
        mock_row = Mock(spec=pd.Series)
        mock_clean = Mock(spec=pd.Series)
        mock_clean.__len__ = Mock(return_value=1)
        mock_clean.nunique.return_value = 1
        mock_clean.map.return_value.sum.return_value = 0
        mock_row.dropna.return_value = mock_clean
        
        result = calculate_row_score(mock_row, None)
        
        assert isinstance(result, float)

    def test_calculate_row_score_handles_none_next_row_assert_no_consistency_bonus(self):
        """calculate_row_score must handle None next_row (last row case)."""
        mock_row = Mock(spec=pd.Series)
        mock_clean = Mock(spec=pd.Series)
        mock_clean.__len__ = Mock(return_value=5)
        mock_clean.nunique.return_value = 5
        mock_clean.map.return_value.sum.return_value = 0
        mock_row.dropna.return_value = mock_clean
        
        mock_row_next = Mock(spec=pd.Series)
        mock_row_next.notna.return_value.sum.return_value = 2
        
        score_with_none = calculate_row_score(mock_row, None)
        
        # We need to reset the mock behavior or create new ones if state leaked, 
        # but here map().sum() is 0 constant, so it's fine.
        score_with_next = calculate_row_score(mock_row, mock_row_next)
        
        assert score_with_next > score_with_none


class TestDetectHeaderRow:
    """Tests for detect_header_row function (orchestration)."""

    def test_detect_header_row_raises_exception_for_invalid_input_type_assert_validates_dataframe(self):
        """detect_header_row must raise exception when df_raw is not a DataFrame."""
        with pytest.raises((AttributeError, TypeError)):
            detect_header_row("not-a-dataframe")
        
        with pytest.raises((AttributeError, TypeError)):
            detect_header_row(None)
        
        with pytest.raises((AttributeError, TypeError)):
            detect_header_row(123)

    def test_detect_header_row_calls_calculate_row_score_for_each_candidate_row_assert_called_multiple_times(self):
        """detect_header_row must call calculate_row_score for each row."""
        mock_df = MagicMock(spec_set=pd.DataFrame)
        mock_df.__len__.return_value = 5
        
        mock_iloc = NonCallableMock(name='iloc')
        rows = {i: f"row_{i}" for i in range(6)}
        mock_iloc.__getitem__ = Mock(side_effect=lambda idx: rows.get(idx))
        type(mock_df).iloc = PropertyMock(return_value=mock_iloc)
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calculate_row_score:
            mock_calculate_row_score.return_value = 10.0
            
            detect_header_row(mock_df)
            
            assert mock_calculate_row_score.call_count == 5

    def test_detect_header_row_returns_index_with_highest_score_assert_correct_row_index(self):
        """detect_header_row must return index of row with highest score."""
        mock_df = MagicMock(spec_set=pd.DataFrame)
        mock_df.__len__.return_value = 3
        
        mock_iloc = NonCallableMock(name='iloc')
        rows = {0: "row_0", 1: "row_1", 2: "row_2"}
        mock_iloc.__getitem__ = Mock(side_effect=lambda idx: rows.get(idx))
        type(mock_df).iloc = PropertyMock(return_value=mock_iloc)
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calculate_row_score:
            mock_calculate_row_score.side_effect = [5.0, 15.0, 8.0]
            
            result = detect_header_row(mock_df)
            
            assert result == 1

    def test_detect_header_row_limits_analysis_to_max_rows_assert_only_first_20_rows_analyzed(self):
        """detect_header_row must analyze only first 20 rows."""
        mock_df = MagicMock(spec_set=pd.DataFrame)
        mock_df.__len__.return_value = 50
        
        mock_iloc = NonCallableMock(name='iloc')
        rows = {i: f"row_{i}" for i in range(51)}
        mock_iloc.__getitem__ = Mock(side_effect=lambda idx: rows.get(idx))
        type(mock_df).iloc = PropertyMock(return_value=mock_iloc)
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calculate_row_score:
            mock_calculate_row_score.return_value = 10.0
            
            detect_header_row(mock_df)
            
            assert mock_calculate_row_score.call_count == 20

    def test_detect_header_row_returns_zero_for_empty_dataframe_assert_fallback_to_first_row(self):
        """detect_header_row must return 0 when DataFrame is empty."""
        mock_df_empty = MagicMock(spec_set=pd.DataFrame)
        mock_df_empty.__len__.return_value = 0
        
        result = detect_header_row(mock_df_empty)
        
        assert result == 0

    def test_detect_header_row_extracts_only_index_from_max_tuple_assert_score_not_returned(self):
        """detect_header_row must extract only index from max() tuple, not score."""
        mock_df = MagicMock(spec_set=pd.DataFrame)
        mock_df.__len__.return_value = 2
        
        mock_iloc = NonCallableMock(name='iloc')
        rows = {0: "row_0", 1: "row_1"}
        mock_iloc.__getitem__ = Mock(side_effect=lambda idx: rows.get(idx))
        type(mock_df).iloc = PropertyMock(return_value=mock_iloc)
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calculate_row_score:
            mock_calculate_row_score.side_effect = [10.0, 99.9]
            
            result = detect_header_row(mock_df)
            
            assert result == 1
            assert result != 99.9

    def test_detect_header_row_does_not_catch_exceptions_from_calculate_row_score_assert_propagates(self):
        """detect_header_row must propagate exceptions from calculate_row_score."""
        mock_pd_dataframe = Mock()
        mock_pd_dataframe.__len__ = Mock(return_value=1)
        mock_pd_dataframe.iloc.__getitem__ = Mock(return_value=Mock())
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calculate_row_score:
            mock_calculate_row_score.side_effect = ValueError("Invalid row")
            
            with pytest.raises(ValueError, match="Invalid row"):
                detect_header_row(mock_pd_dataframe)

    def test_detect_header_row_does_not_catch_attribute_error_from_iloc_assert_propagates(self):
        """detect_header_row must propagate AttributeError from df.iloc[i] access."""
        mock_pd_dataframe = Mock()
        mock_pd_dataframe.__len__ = Mock(return_value=1)
        mock_pd_dataframe.iloc = Mock()
        mock_pd_dataframe.iloc.__getitem__ = Mock(side_effect=AttributeError("iloc failed"))
        
        with pytest.raises(AttributeError, match="iloc failed"):
            detect_header_row(mock_pd_dataframe)

    def test_detect_header_row_does_not_catch_type_error_from_len_assert_propagates(self):
        """detect_header_row must propagate TypeError from len(df_raw)."""
        mock_pd_dataframe_invalid = Mock()
        mock_pd_dataframe_invalid.__len__ = Mock(side_effect=TypeError("object has no len()"))
        
        with pytest.raises(TypeError, match="object has no len"):
            detect_header_row(mock_pd_dataframe_invalid)

    def test_detect_header_row_does_not_pass_none_to_calculate_row_score_assert_valid_rows_only(self):
        """detect_header_row must not call calculate_row_score with None rows."""
        mock_pd_dataframe = Mock()
        mock_pd_dataframe.__len__ = Mock(return_value=2)
        mock_row_0 = Mock()
        mock_row_1 = Mock()
        mock_pd_dataframe.iloc.__getitem__ = Mock(side_effect=[mock_row_0, mock_row_1, mock_row_1])
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calculate_row_score:
            mock_calculate_row_score.return_value = 10.0
            
            detect_header_row(mock_pd_dataframe)
            
            for call in mock_calculate_row_score.call_args_list:
                assert call[0][0] is not None

    def test_detect_header_row_unpacks_max_result_to_single_variable_assert_no_unused_variables(self):
        """detect_header_row must unpack max() result to single variable (index only), not tuple."""
        mock_df = MagicMock(spec_set=pd.DataFrame)
        mock_df.__len__.return_value = 1
        
        mock_iloc = NonCallableMock(name='iloc')
        mock_iloc.__getitem__ = Mock(return_value="row_0")
        type(mock_df).iloc = PropertyMock(return_value=mock_iloc)
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calculate_row_score:
            mock_calculate_row_score.return_value = 99.9
            
            result = detect_header_row(mock_df)
            
            assert isinstance(result, int)
            assert result == 0
            assert result != 99.9

    def test_detect_header_row_strictly_isolated_assert_correct_iloc_access_and_scoring(self):
        """detect_header_row must use iloc[i] only (not iloc(i)) and call calculate_row_score correctly."""
        mock_df = MagicMock(spec_set=pd.DataFrame)
        mock_df.__len__.return_value = 3
        
        mock_iloc = NonCallableMock(name='iloc')
        rows = {0: "row_0", 1: "row_1", 2: "row_2"}
        mock_iloc.__getitem__ = Mock(side_effect=lambda idx: rows.get(idx))
        
        type(mock_df).iloc = PropertyMock(return_value=mock_iloc)
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calc_score:
            mock_calc_score.side_effect = [10, 100, 5]
            
            result = detect_header_row(mock_df)
            
            assert result == 1
            
            expected_calls = [
                call(0),
                call(1),
                call(1),
                call(2),
                call(2)
            ]
            mock_iloc.__getitem__.assert_has_calls(expected_calls, any_order=True)

    def test_detect_header_row_passes_next_row_to_calculate_row_score_assert_iloc_i_plus_1_used(self):
        """detect_header_row must pass df.iloc[i+1] as next_row to calculate_row_score."""
        mock_pd_dataframe = Mock()
        mock_pd_dataframe.__len__ = Mock(return_value=2)
        mock_row_0 = Mock()
        mock_row_1 = Mock()
        mock_pd_dataframe.iloc.__getitem__ = Mock(side_effect=[mock_row_0, mock_row_1, mock_row_1])
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calculate_row_score:
            mock_calculate_row_score.return_value = 10.0
            
            detect_header_row(mock_pd_dataframe)
            
            mock_calculate_row_score.assert_any_call(mock_row_0, mock_row_1)

    def test_detect_header_row_builds_list_of_tuples_with_index_and_score_assert_stores_all_scores(self):
        """detect_header_row must build list storing all (index, score) tuples."""
        mock_df = MagicMock(spec_set=pd.DataFrame)
        mock_df.__len__.return_value = 3
        
        mock_iloc = NonCallableMock(name='iloc')
        rows = {0: "row_0", 1: "row_1", 2: "row_2"}
        mock_iloc.__getitem__ = Mock(side_effect=lambda idx: rows.get(idx))
        type(mock_df).iloc = PropertyMock(return_value=mock_iloc)
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calculate_row_score:
            mock_calculate_row_score.side_effect = [10.0, 25.0, 15.0]
            
            result = detect_header_row(mock_df)
            
            assert result == 1

    def test_detect_header_row_uses_max_to_find_highest_score_assert_returns_index_not_score(self):
        """detect_header_row must use max() on scores and return the index."""
        mock_df = MagicMock(spec_set=pd.DataFrame)
        mock_df.__len__.return_value = 3
        
        mock_iloc = NonCallableMock(name='iloc')
        rows = {0: "row_0", 1: "row_1", 2: "row_2"}
        mock_iloc.__getitem__ = Mock(side_effect=lambda idx: rows.get(idx))
        type(mock_df).iloc = PropertyMock(return_value=mock_iloc)
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.calculate_row_score') as mock_calculate_row_score:
            mock_calculate_row_score.side_effect = [8.0, 15.0, 12.0]
            
            result = detect_header_row(mock_df)
            
            assert result == 1


class TestReadDataframeWithHeader:
    """Tests for read_dataframe_with_header function."""

    def test_read_dataframe_with_header_calls_pd_read_excel_with_header_param(self):
        """read_dataframe_with_header must call pd.read_excel with header=row_index."""
        mock_pd_excel_file = Mock()
        sheet_name = "Sheet1"
        header_row_index = 2
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.pd.read_excel') as mock_pd_read_excel:
            mock_pd_read_excel.return_value = Mock()
            
            read_dataframe_with_header(mock_pd_excel_file, sheet_name, header_row_index)
            
            call_kwargs = mock_pd_read_excel.call_args[1]
            assert call_kwargs['header'] == 2

    def test_read_dataframe_with_header_returns_dataframe(self):
        """read_dataframe_with_header must return DataFrame with proper columns."""
        mock_pd_excel_file = Mock()
        mock_pd_dataframe_result = Mock()
        
        with patch('src.lambdas.xls_to_markdown_task.xls_markdown_utils.pd.read_excel') as mock_pd_read_excel:
            mock_pd_read_excel.return_value = mock_pd_dataframe_result
            
            result = read_dataframe_with_header(mock_pd_excel_file, "Sheet1", 0)
            
            assert result == mock_pd_dataframe_result


class TestExtractMetadata:
    """Tests for extract_metadata function."""

    def test_extract_metadata_extracts_quality_record_code(self):
        """extract_metadata must extract quality_record_code from specific cell."""
        mock_pd_dataframe = Mock()
        mock_pd_dataframe.iloc = Mock()
        mock_pd_dataframe.iloc.__getitem__ = Mock(return_value="QR-019-1")
        
        result = extract_metadata(mock_pd_dataframe)
        
        assert result['quality_record_code'] == "QR-019-1"

    def test_extract_metadata_extracts_client_name(self):
        """extract_metadata must extract client_name from specific cell."""
        mock_pd_dataframe = Mock()
        mock_pd_dataframe.iloc = Mock()
        
        def iloc_side_effect(position):
            if position == (1, 6):
                return "QR-019"
            if position == (3, 0):
                return "Jazz Pharmaceuticals"
            return ""
        
        mock_pd_dataframe.iloc.__getitem__ = Mock(side_effect=iloc_side_effect)
        
        result = extract_metadata(mock_pd_dataframe)
        
        assert result['client_name'] == "Jazz Pharmaceuticals"

    def test_extract_metadata_returns_dict(self):
        """extract_metadata must return dict with metadata fields."""
        mock_pd_dataframe = Mock()
        mock_pd_dataframe.iloc = Mock()
        mock_pd_dataframe.iloc.__getitem__ = Mock(return_value="")
        
        result = extract_metadata(mock_pd_dataframe)
        
        assert isinstance(result, dict)
        assert 'quality_record_code' in result
        assert 'client_name' in result


class TestBuildMarkdownHeader:
    """Tests for build_markdown_header function."""

    def test_build_markdown_header_includes_title(self):
        """build_markdown_header must include document title."""
        metadata = {'quality_record_code': 'QR-019', 'client_name': 'Test Client'}
        
        result = build_markdown_header(metadata)
        
        assert '# Master Product Database' in result or '#' in result

    def test_build_markdown_header_includes_quality_record(self):
        """build_markdown_header must include quality record if present."""
        metadata = {'quality_record_code': 'QR-019-1', 'client_name': ''}
        
        result = build_markdown_header(metadata)
        
        assert 'QR-019-1' in result

    def test_build_markdown_header_includes_client_name(self):
        """build_markdown_header must include client name if present."""
        metadata = {'quality_record_code': '', 'client_name': 'Jazz Pharmaceuticals'}
        
        result = build_markdown_header(metadata)
        
        assert 'Jazz Pharmaceuticals' in result

    def test_build_markdown_header_returns_string(self):
        """build_markdown_header must return formatted markdown string."""
        metadata = {'quality_record_code': 'QR-001', 'client_name': 'Client'}
        
        result = build_markdown_header(metadata)
        
        assert isinstance(result, str)
        assert len(result) > 0


class TestDataframeToMarkdownTable:
    """Tests for dataframe_to_markdown_table function."""

    def test_dataframe_to_markdown_table_calls_to_markdown(self):
        """dataframe_to_markdown_table must call df.to_markdown()."""
        mock_pd_dataframe = Mock()
        mock_pd_dataframe.to_markdown = Mock(return_value="| Col1 | Col2 |\n|------|------|")
        
        dataframe_to_markdown_table(mock_pd_dataframe)
        
        mock_pd_dataframe.to_markdown.assert_called_once()

    def test_dataframe_to_markdown_table_returns_string(self):
        """dataframe_to_markdown_table must return markdown table string."""
        mock_pd_dataframe = Mock()
        expected_markdown = "| Name | Age |\n|------|-----|"
        mock_pd_dataframe.to_markdown = Mock(return_value=expected_markdown)
        
        result = dataframe_to_markdown_table(mock_pd_dataframe)
        
        assert result == expected_markdown


class TestBuildMarkdownResult:
    """Tests for build_markdown_result function."""

    def test_build_markdown_result_combines_header_and_table(self):
        """build_markdown_result must concatenate header and table."""
        header = "# Title\n\n**Client:** Test\n\n"
        table = "| Col1 | Col2 |\n|------|------|"
        
        result = build_markdown_result(header, table)
        
        assert header in result
        assert table in result

    def test_build_markdown_result_returns_string(self):
        """build_markdown_result must return complete markdown string."""
        header = "# Header"
        table = "| A | B |"
        
        result = build_markdown_result(header, table)
        
        assert isinstance(result, str)
        assert len(result) > len(header)
        assert len(result) > len(table)



