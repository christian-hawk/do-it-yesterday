# Confidence Score Guide

This guide explains how to implement field-level confidence scoring in your extraction schemas. The confidence score feature enables the LLM to provide a qualitative assessment of extraction certainty for each field.

---

## Table of Contents

- [Overview](#overview)
- [Quick Start](#quick-start)
- [Schema Definition](#schema-definition)
- [Implementation Guide](#implementation-guide)
- [Complete Example](#complete-example)
- [Interpreting Results](#interpreting-results)
- [Best Practices](#best-practices)

---

## Overview

### What is Confidence Scoring?

Confidence scoring allows the extraction system to report how certain it is about each extracted value. Instead of returning just the extracted data, fields can include:

- **confidence**: A score from 0.00 (0%) to 1.00 (100%)
- **reasoning**: A technical explanation of why that score was assigned

### Why Use It?

- **Quality Assurance**: Identify extractions that may need human review
- **Automation Thresholds**: Set confidence cutoffs for automated workflows
- **Audit Trail**: Understand why specific values were extracted
- **Risk Mitigation**: Flag ambiguous or uncertain extractions

### How It Works

The confidence score feature is **schema-driven**. No system changes are required. Simply define a `confidence_metadata` structure in your JSON Schema and apply it to the fields you want to track.

---

## Quick Start

Add this minimal definition to your schema to enable confidence scoring for any field:

```json
{
  "definitions": {
    "confidence_metadata": {
      "type": "object",
      "required": ["value", "confidence", "reasoning"],
      "properties": {
        "value": {},
        "confidence": {
          "type": "number",
          "minimum": 0,
          "maximum": 1
        },
        "reasoning": {
          "type": "string"
        }
      }
    }
  }
}
```

Then apply it to a field using `allOf`:

```json
{
  "lot_number": {
    "allOf": [
      { "$ref": "#/definitions/confidence_metadata" },
      { 
        "properties": { 
          "value": { 
            "type": "string",
            "description": "product lot number"
          } 
        } 
      }
    ]
  }
}
```

---

## Schema Definition

### The confidence_metadata Object

The `confidence_metadata` definition provides the structure for confidence-scored fields:

```json
{
  "confidence_metadata": {
    "type": "object",
    "required": ["value", "confidence", "reasoning"],
    "properties": {
      "value": {
        "description": "The extracted value from the source text."
      },
      "confidence": {
        "type": "number",
        "minimum": 0.00,
        "maximum": 1.00,
        "description": "Heuristic confidence score (0.00 (0%) to 1.00 (100%)) for this property's value extraction. A qualitative assessment of semantic certainty. Higher scores reflect a definitive, unambiguous match between the source text and the intended field. Lower the score to express doubt arising from context ambiguity, competing values for the same field, or structural inconsistencies in the source text."
      },
      "reasoning": {
        "type": "string",
        "description": "Technical justification of the confidence score."
      }
    }
  }
}
```

### Field Descriptions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `value` | any | Yes | The extracted value. Type is defined per-field via `allOf` composition. |
| `confidence` | number | Yes | Score between 0.00 (no confidence) and 1.00 (full confidence). |
| `reasoning` | string | No | Technical explanation of the confidence assessment. |

---

## Implementation Guide

### Step 1: Add the Definition

Include the `confidence_metadata` definition in your schema's `definitions` block:

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Your Schema Title",
  "definitions": {
    "confidence_metadata": {
      "type": "object",
      "required": ["value", "confidence", "reasoning"],
      "properties": {
        "value": {
          "description": "The extracted value from the source text."
        },
        "confidence": {
          "type": "number",
          "minimum": 0,
          "maximum": 1,
          "description": "Heuristic confidence score (0.00 (0%) to 1.00 (100%)) for this property's value extraction. A qualitative assessment of semantic certainty. Higher scores reflect a definitive, unambiguous match between the source text and the intended field. Lower the score to express doubt arising from context ambiguity, competing values for the same field, or structural inconsistencies in the source text."
        },
        "reasoning": {
          "type": "string",
          "description": "Technical justification of the confidence score."
        }
      }
    }
  },
  "type": "object",
  "properties": {
    // Your fields here
  }
}
```

### Step 2: Apply to Fields

Use `allOf` to compose `confidence_metadata` with field-specific constraints:

```json
{
  "din": {
    "description": "Drug Identification Number (DIN)",
    "allOf": [
      {
        "$ref": "#/definitions/confidence_metadata"
      },
      {
        "properties": {
          "value": {
            "type": "string",
            "pattern": "^[0-9]{8}$",
            "examples": ["12345678"]
          }
        }
      }
    ]
  }
}
```

This pattern:
1. References the base `confidence_metadata` structure
2. Extends the `value` field with specific type constraints (e.g., regex pattern)

### Step 3: Mark Fields as Required

Add confidence-scored fields to the `required` array as needed:

```json
{
  "required": ["din", "lot_number", "expiry_date"]
}
```

---

## Complete Example

### Full Schema (Label OCR Extraction)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "$id": "https://example.com/schemas/label-ocr-extraction.json",
  "title": "Label OCR Data Extraction",
  "definitions": {
    "confidence_metadata": {
      "type": "object",
      "required": ["value", "confidence", "reasoning"]
      "properties": {
        "value": {
          "description": "The extracted value from the source text."
        },
        "confidence": {
          "type": "number",
          "minimum": 0,
          "maximum": 1,
          "description": "Heuristic confidence score (0.00 to 1.00) for this property's value extraction. A qualitative assessment of semantic certainty. Higher scores reflect a definitive, unambiguous match between the source text and the intended field. Lower the score to express doubt arising from context ambiguity, competing values for the same field, or structural inconsistencies in the source text."
        },
        "reasoning": {
          "type": "string",
          "description": "Technical justification of the confidence score."
        }
      }
    }
  },
  "type": "object",
  "properties": {
    "din": {
      "description": "Drug Identification Number (DIN)",
      "allOf": [
        { "$ref": "#/definitions/confidence_metadata" },
        {
          "properties": {
            "value": {
              "type": "string",
              "pattern": "^[0-9]{8}$",
              "examples": ["12345678"]
            }
          }
        }
      ]
    },
    "lot_number": {
      "description": "Manufacturing lot number",
      "allOf": [
        { "$ref": "#/definitions/confidence_metadata" },
        {
          "properties": {
            "value": {
              "type": "string",
              "minLength": 1,
              "maxLength": 50,
              "examples": ["LOT123A"]
            }
          }
        }
      ]
    },
    "expiry_date": {
      "description": "Product expiry date",
      "allOf": [
        { "$ref": "#/definitions/confidence_metadata" },
        {
          "properties": {
            "value": {
              "type": "string",
              "format": "date"
            }
          }
        }
      ]
    },
    "label_code": {
      "description": "Label identifier code",
      "allOf": [
        { "$ref": "#/definitions/confidence_metadata" },
        {
          "properties": {
            "value": {
              "type": "string",
              "minLength": 1,
              "maxLength": 100,
              "examples": ["LC-001"]
            }
          }
        }
      ]
    }
  },
  "required": ["din", "lot_number", "expiry_date", "label_code"],
  "additionalProperties": false
}
```

### Sample Output

```json
{
  "din": {
    "value": "02345678",
    "confidence": 1.0,
    "reasoning": "Clearly labeled as 'DIN' on the product label with exact 8-digit format."
  },
  "lot_number": {
    "value": "LOTS4190E",
    "confidence": 1.0,
    "reasoning": "The value is prefixed with 'LOT', a common identifier for lot numbers."
  },
  "expiry_date": {
    "value": "2027-07-01",
    "confidence": 0.7,
    "reasoning": "The date '2027-07' was extracted. A day was not specified, so the first day of the month is assumed as a default for schema compliance, but this reduces confidence."
  },
  "label_code": {
    "value": "69973 Rev 04",
    "confidence": 0.9,
    "reasoning": "Extracted from the text '69973 Rev 04', which appears to be a label revision code. Another potential value 'BOM Rev #2 SB 25-42050' exists at the top of the document."
  }
}
```

---

## Interpreting Results

### Recommended Thresholds

| Score | Confidence Level | Traffic Light | Recommended Action |
|-------|------------------|---------------|-------------------|
| 1.00 | High | Green | Accept automatically |
| 0.90 - 0.99 | Medium | Yellow | Review if critical field |
| < 0.90 | Low | Red | Human review required |

### Understanding the Reasoning

The `reasoning` field explains why a particular confidence score was assigned. Common reasons include:

- **High confidence (1.0)**: "Directly extracted from labeled field" or "Exact match with expected format"
- **Medium confidence (0.9)**: "Multiple potential values exist" or "Minor format adjustment required"
- **Low confidence (<0.9)**: "Value inferred from context" or "Conflicting information in document"

---

## Best Practices

### 1. Prioritize Critical Fields

Apply confidence scoring to fields where extraction errors have business impact:
- Regulatory identifiers (DIN, NPN, Lot numbers)
- Dates (expiry, manufacturing)
- Financial values
- Contact information

### 2. Use Reasoning for Audit Trails or Human in The Loop

The `reasoning` field provides valuable context for:
- Quality audits
- Debugging extraction issues
- Training and improving schemas
- Human in the loop direction

### 3. Set Appropriate Thresholds

i.e: Adjust your automation thresholds based on field criticality:
- **Mission-critical fields**: Require 1.0 confidence
- **Important fields**: Accept >= 0.9 with flagging
- **Nice-to-have fields**: Accept >= 0.7

### 4. Handle Missing Confidence Gracefully

If a field cannot be extracted, the LLM may omit it entirely. Design your downstream systems to handle:
- Missing fields
- `null` values
- Low confidence scores

### 5. Iterate on Your Schema

Use the `reasoning` output to identify patterns:
- Recurring low-confidence explanations **may** indicate schema improvements needed
- Ambiguous field descriptions can be clarified
- Regex patterns can be adjusted based on actual extractions
