SHELL := /bin/bash

INTEGRATION_ENV := set -a && source .env.integration.test && set +a
INTEGRATION_DIR := tests/integration
UNIT_DIR := tests/unit

.PHONY: deploy-fixtures-integration test-integration-setup test-integration-all test-unit-all deploy-all deploy-lambdas deploy-state-machines decommission clean-stuck-docs

deploy-fixtures-integration:
	echo "Deploying all infrastructure"
	scripts/deploy_all.sh .env.integration.test
	echo "Uploading fixtures"
	$(INTEGRATION_ENV) && tests/fixtures/upload_fixtures.sh

test-integration-setup: deploy-fixtures-integration

test-integration-all: deploy-fixtures-integration
	echo "Running integration tests"
	$(INTEGRATION_ENV) && pytest $(INTEGRATION_DIR)/ -v

test-unit-all:
	echo "Running unit tests"
	pytest $(UNIT_DIR)/ -v

deploy-all:
	@echo "Deploying all infrastructure with .env variables"
	@echo "Note: Lambdas and packaging run in parallel for faster deployment"
	scripts/deploy_all.sh .env
	@echo ""
	@echo "Updating backend .env with ML Pipeline URL..."
	@FUNCTION_URL=$$(aws --endpoint-url=http://localhost:4566 --region eu-central-1 lambda get-function-url-config --function-name api-handler --query 'FunctionUrl' --output text 2>/dev/null || echo ""); \
	if [ -n "$$FUNCTION_URL" ] && [ "$$FUNCTION_URL" != "None" ]; then \
		echo "  Function URL: $$FUNCTION_URL"; \
		ML_ENDPOINT="$${FUNCTION_URL}jobs"; \
		if grep -q "^ML_PIPELINE_ENDPOINT=" ../backend/.env; then \
			sed -i.bak "s|^ML_PIPELINE_ENDPOINT=.*|ML_PIPELINE_ENDPOINT=$$ML_ENDPOINT|" ../backend/.env && rm -f ../backend/.env.bak; \
			echo "✓ Updated ML_PIPELINE_ENDPOINT in backend/.env"; \
		else \
			echo "" >> ../backend/.env; \
			echo "ML_PIPELINE_ENDPOINT=$$ML_ENDPOINT" >> ../backend/.env; \
			echo "✓ Added ML_PIPELINE_ENDPOINT to backend/.env"; \
		fi; \
	else \
		echo "⚠ Could not get Lambda Function URL - backend/.env not updated"; \
		echo "  Run manually: aws --endpoint-url=http://localhost:4566 --region eu-central-1 lambda get-function-url-config --function-name api-handler"; \
	fi

# Deploy only Step Functions state machines (useful for updating definitions)
deploy-state-machines:
	@echo "Deploying Step Functions state machines..."
	@set -a && source .env && set +a && \
	./scripts/deploy_state_machine.sh .env ocr-llm-pipeline && \
	./scripts/deploy_state_machine.sh .env consolidation-pipeline
	@echo "✓ State machines deployed"

# Deploy only Lambda functions (parallel packaging and deployment)
deploy-lambdas:
	@echo "Deploying Lambda functions only..."
	@set -a && source .env && set +a && \
	TEXTRACTOR_LAYER_ARN=$$(cat .layer-arn 2>/dev/null || echo "$$TEXTRACTOR_LAYER_ARN") && \
	EXTRACTION_STATE_MACHINE_ARN=$$(cat .extraction-state-machine-arn 2>/dev/null || echo "$$EXTRACTION_STATE_MACHINE_ARN") && \
	CONSOLIDATION_STATE_MACHINE_ARN=$$(cat .consolidation-state-machine-arn 2>/dev/null || echo "$$CONSOLIDATION_STATE_MACHINE_ARN") && \
	export TEXTRACTOR_LAYER_ARN EXTRACTION_STATE_MACHINE_ARN CONSOLIDATION_STATE_MACHINE_ARN && \
	./scripts/deploy_lambdas.sh .env

test-e2e-all:
	echo "Running end-to-end tests"
	echo "Make sure your locastack is deployed with valid gemini key and IS_LOCAL_DEV is set to true"
	pytest tests/e2e -n 2 --dist loadscope -vs

decommission:
	@echo "Decommissioning LocalStack and cleaning up..."
	@docker-compose down -v
	@rm -rf dist/
	@rm -f .layer-arn .extraction-state-machine-arn .consolidation-state-machine-arn
	@echo "✓ LocalStack stopped and all artifacts cleaned"

clean-stuck-docs:
	@echo "Cleaning up stuck processing documents from database..."
	@cd ../backend && \
	source .env && \
	PGPASSWORD="$$DB_PASSWORD" psql -h "$$DB_HOST" -p "$$DB_PORT" -U "$$DB_USERNAME" -d "$$DB_DATABASE" \
	-c "DELETE FROM mpd_documents WHERE parse_status = 'Parsing' AND ml_job_status = 'PENDING' RETURNING id, filename;" && \
	echo "✓ Stuck documents cleaned up"