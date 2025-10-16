{
    "Comment": "OCR + LLM Pipeline - Textract OCR, LLM extraction, persistence, webhook",
    "StartAt": "OCRTask",
    "States": {
        "OCRTask": {
            "Type": "Task",
            "Resource": "${ocr_lambda_arn}",
            "ResultPath": "$.ocrResult",
            "Next": "LLMTask",
            "Catch": [
                {
                    "ErrorEquals": [
                        "States.ALL"
                    ],
                    "ResultPath": "$.error",
                    "Next": "HandleFailure"
                }
            ]
        },
        "LLMTask": {
            "Type": "Task",
            "Resource": "${llm_lambda_arn}",
            "Parameters": {
                "jobId.$": "$.jobId",
                "callbackUrl.$": "$.callbackUrl",
                "schema.$": "$.schema",
                "ocrResult.$": "$.ocrResult"
            },
            "ResultPath": "$.llmResult",
            "Next": "PersistSuccess",
            "Catch": [
                {
                    "ErrorEquals": [
                        "States.ALL"
                    ],
                    "ResultPath": "$.error",
                    "Next": "HandleFailure"
                }
            ]
        },
        "PersistSuccess": {
            "Type": "Task",
            "Resource": "${persistence_lambda_arn}",
            "Parameters": {
                "jobId.$": "$.jobId",
                "callbackUrl.$": "$.callbackUrl",
                "ocrResult.$": "$.ocrResult",
                "llmResult.$": "$.llmResult"
            },
            "ResultPath": "$.persistenceResult",
            "Next": "DeliverSuccessWebhook",
            "Retry": [
                {
                    "ErrorEquals": [
                        "States.ALL"
                    ],
                    "MaxAttempts": 3,
                    "BackoffRate": 2.0
                }
            ],
            "Catch": [
                {
                    "ErrorEquals": [
                        "States.ALL"
                    ],
                    "ResultPath": "$.error",
                    "Next": "HandleFailure"
                }
            ]
        },
        "DeliverSuccessWebhook": {
            "Type": "Task",
            "Resource": "${webhook_lambda_arn}",
            "Parameters": {
                "jobId.$": "$.jobId",
                "callbackUrl.$": "$.callbackUrl",
                "status": "COMPLETED",
                "resultUrl.$": "$.persistenceResult.resultUrl",
                "confidence.$": "$.ocrResult.confidence",
                "ocrProcessingTimeSeconds.$": "$.ocrResult.ocr_processing_time_seconds",
                "llmProcessingTimeSeconds.$": "$.llmResult.llm_processing_time_seconds",
                "llmTokenUsage.$": "$.llmResult.token_usage"
            },
            "ResultPath": "$.webhookResult",
            "Next": "SuccessState",
            "Catch": [
                {
                    "ErrorEquals": [
                        "States.ALL"
                    ],
                    "ResultPath": "$.webhookError",
                    "Next": "SuccessState"
                }
            ]
        },
        "HandleFailure": {
            "Type": "Task",
            "Resource": "${persistence_lambda_arn}",
            "Parameters": {
                "jobId.$": "$.jobId",
                "callbackUrl.$": "$.callbackUrl",
                "workflowStatus": "FAILED",
                "error.$": "$.error"
            },
            "ResultPath": "$.persistenceResult",
            "Next": "DeliverFailureWebhook"
        },
        "DeliverFailureWebhook": {
            "Type": "Task",
            "Resource": "${webhook_lambda_arn}",
            "Parameters": {
                "jobId.$": "$.jobId",
                "callbackUrl.$": "$.callbackUrl",
                "status": "FAILED",
                "errorMessage.$": "$.persistenceResult.errorMessage"
            },
            "ResultPath": "$.webhookResult",
            "Next": "FailureState",
            "Catch": [
                {
                    "ErrorEquals": [
                        "States.ALL"
                    ],
                    "ResultPath": "$.webhookError",
                    "Next": "FailureState"
                }
            ]
        },
        "SuccessState": {
            "Type": "Succeed"
        },
        "FailureState": {
            "Type": "Fail",
            "Error": "WorkflowFailed",
            "Cause": "Pipeline execution failed - job updated with error details"
        }
    }
}