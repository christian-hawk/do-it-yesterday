{
	"Comment": "OCR + LLM Pipeline - Processes documents through Textract OCR, Gemini LLM extraction, persistence to S3/DynamoDB, and webhook notification. Failures are routed through persistence to ensure DynamoDB is always updated and webhook callbacks are delivered.",
	"StartAt": "DocTypeValidationTask",
	"States": {
		"DocTypeValidationTask": {
			"Type": "Task",
            "Resource": "${doc_type_validation_lambda_arn}",
			"ResultPath": "$.validationResult",
			"Next": "CheckDocTypeValidation",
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
		"CheckDocTypeValidation": {
			"Type": "Choice",
			"Choices": [
				{
					"Variable": "$.validationResult.valid",
					"BooleanEquals": true,
					"Next": "OCRTask"
				}
			],
			"Default": "HandleDocTypeValidationFailure"
		},
		"HandleDocTypeValidationFailure": {
			"Type": "Task",
            "Resource": "${persistence_lambda_arn}",
			"Parameters": {
				"jobId.$": "$.jobId",
				"callbackUrl.$": "$.callbackUrl",
				"workflowStatus": "REJECTED",
				"rejectionReason.$": "$.validationResult.reason"
			},
			"ResultPath": "$.persistenceResult",
			"Next": "DeliverDocTypeValidationFailureWebhook"
		},
		"DeliverDocTypeValidationFailureWebhook": {
			"Type": "Task",
            "Resource": "${webhook_lambda_arn}",
			"Parameters": {
				"jobId.$": "$.jobId",
				"callbackUrl.$": "$.callbackUrl",
				"status": "REJECTED",
				"rejectionReason.$": "$.validationResult.reason"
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
		"OCRTask": {
			"Type": "Task",
            "Resource": "${ocr_lambda_arn}",
			"ResultPath": "$.ocrResult",
			"Next": "InitializeRetryCounter",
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
		"InitializeRetryCounter": {
			"Type": "Pass",
			"Parameters": {
				"jobId.$": "$.jobId",
				"callbackUrl.$": "$.callbackUrl",
				"schema.$": "$.schema",
				"ocrResult.$": "$.ocrResult",
				"retryCount": 0,
				"validationErrors": []
			},
			"Next": "LLMTask"
		},
		"LLMTask": {
			"Type": "Task",
            "Resource": "${llm_lambda_arn}",
			"Parameters": {
				"jobId.$": "$.jobId",
				"callbackUrl.$": "$.callbackUrl",
				"schema.$": "$.schema",
				"ocrResult.$": "$.ocrResult",
				"retryCount.$": "$.retryCount",
				"validationErrors.$": "$.validationErrors"
			},
			"ResultPath": "$.llmResult",
			"Next": "ValidationTask",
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
			"Parameters": {
				"jobId.$": "$.jobId",
				"schema.$": "$.schema",
				"llmResult.$": "$.llmResult",
				"retryCount.$": "$.retryCount"
			},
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
					"Next": "IncrementRetryCounter"
				}
			],
			"Default": "MergeValidationResult"
		},
		"IncrementRetryCounter": {
			"Type": "Pass",
			"Parameters": {
				"jobId.$": "$.jobId",
				"callbackUrl.$": "$.callbackUrl",
				"schema.$": "$.schema",
				"ocrResult.$": "$.ocrResult",
				"retryCount.$": "States.MathAdd($.retryCount, 1)",
				"validationErrors.$": "$.validationResult.errors"
			},
			"Next": "LLMTask"
		},
		"MergeValidationResult": {
			"Type": "Pass",
			"Parameters": {
				"jobId.$": "$.jobId",
				"callbackUrl.$": "$.callbackUrl",
				"ocrResult.$": "$.ocrResult",
				"llmResult": {
					"job_id.$": "$.llmResult.job_id",
					"s3_result_key.$": "$.llmResult.s3_result_key",
					"s3_conversation_key.$": "$.llmResult.s3_conversation_key",
					"llm_processing_time_seconds.$": "$.llmResult.llm_processing_time_seconds",
					"token_usage.$": "$.llmResult.token_usage",
					"validation_result": {
						"validation_status.$": "$.validationResult.validation_status",
						"validation_error.$": "$.validationResult.validation_error"
					}
				}
			},
			"Next": "PersistSuccess"
		},
		"PersistSuccess": {
			"Type": "Task",
            "Resource": "${persistence_lambda_arn}",
			"Parameters": {
				"jobId.$": "$.jobId",
				"callbackUrl.$": "$.callbackUrl",
				"ocrResult.$": "$.ocrResult",
				"llmResult.$": "$.llmResult",
				"validationResult.$": "$.llmResult.validation_result"
			},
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
			"Parameters": {
				"jobId.$": "$.jobId",
				"callbackUrl.$": "$.callbackUrl",
				"status": "COMPLETED",
				"resultUrl.$": "$.persistenceResult.resultUrl",
				"confidence.$": "$.ocrResult.confidence",
				"ocrProcessingTimeSeconds.$": "$.ocrResult.ocr_processing_time_seconds",
				"llmProcessingTimeSeconds.$": "$.llmResult.llm_processing_time_seconds",
				"llmTokenUsage.$": "$.llmResult.token_usage",
				"validationResult.$": "$.llmResult.validation_result"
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
			"Cause": "Pipeline execution failed - job record updated with error details"
		}
	}
}