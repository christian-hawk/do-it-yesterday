{
    "Comment": "Consolidation Pipeline - Process, consensus and validation of a set of documents - Processes consensus using Gemini LLM, persistence to S3/DynamoDB, and webhook notification. Failures are routed through persistence to ensure DynamoDB is always updated and webhook callbacks are delivered.",
    "StartAt": "SetJobStatusRunning",
    "States": {
        "SetJobStatusRunning": {
            "Type": "Task",
            "Resource": "arn:aws:states:::dynamodb:updateItem",
            "Parameters": {
                "TableName.$": "$.jobsTableName",
                "Key": {
                    "jobId": {
                        "S.$": "$.jobId"
                    }
                },
                "UpdateExpression": "SET #status = :status",
                "ExpressionAttributeNames": {
                    "#status": "status"
                },
                "ExpressionAttributeValues": {
                    ":status": {
                        "S": "RUNNING"
                    }
                }
            },
            "ResultPath": null,
            "Next": "OCRTaskMap",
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
        "OCRTaskMap": {
            "Type": "Pass",
            "QueryLanguage": "JSONata",
            "Output": "{% $merge([$states.input, {\"inputS3Key\": $states.input.documentsKey}]) %}",
            "Next": "InitializeRetryCounter"
        },
        "InitializeRetryCounter": {
            "Type": "Pass",
            "Next": "LLMTask",
            "Result": 0,
            "ResultPath": "$.retryCount"
        },
        "LLMTask": {
            "Type": "Task",
            "Resource": "${llm_lambda_arn}",
            "ResultPath": "$.llmResult",
            "Next": "ValidationTask",
            "Retry": [
                {
                    "ErrorEquals": [
                        "GeminiRateLimitError"
                    ],
                    "IntervalSeconds": 40,
                    "MaxAttempts": 50,
                    "BackoffRate": 1.5,
                    "JitterStrategy": "FULL",
                    "MaxDelaySeconds": 90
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
        "ValidationTask": {
            "Type": "Task",
            "Resource": "${llm_validation_lambda_arn}",
            "ResultPath": "$.validationResult",
            "Next": "CheckValidationStatus",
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
        "CheckValidationStatus": {
            "Type": "Choice",
            "Choices": [
                {
                    "Variable": "$.validationResult.shouldRetry",
                    "BooleanEquals": true,
                    "Next": "PrepareIncrementRetry"
                }
            ],
            "Default": "MergeValidationResult"
        },
        "PrepareIncrementRetry": {
            "Type": "Pass",
            "Parameters": {
                "original.$": "$",
                "update": {
                    "retryCount.$": "States.MathAdd($.retryCount, 1)"
                }
            },
            "Next": "ApplyIncrementRetry"
        },
        "ApplyIncrementRetry": {
            "Type": "Pass",
            "Parameters": {
                "merged.$": "States.JsonMerge($.original, $.update, false)"
            },
            "OutputPath": "$.merged",
            "Next": "LLMTask"
        },
        "MergeValidationResult": {
            "Type": "Pass",
            "Parameters": {
                "validation_status.$": "$.validationResult.validation_status",
                "validation_error.$": "$.validationResult.validation_error"
            },
            "ResultPath": "$.llmResult.validation_result",
            "Next": "PersistSuccess"
        },
        "PersistSuccess": {
            "Type": "Task",
            "Resource": "${persistence_lambda_arn}",
            "ResultPath": "$.persistenceResult",
            "Next": "DeliverSuccessWebhook",
            "Retry": [
                {
                    "ErrorEquals": [
                        "States.ALL"
                    ],
                    "MaxAttempts": 3,
                    "BackoffRate": 2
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
            "Cause": "Pipeline execution failed - job record updated with error details"
        }
    }
}