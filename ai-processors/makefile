SHELL := /bin/bash

INTEGRATION_ENV := set -a && source .env.integration.test && set +a
INTEGRATION_DIR := tests/integration
UNIT_DIR := tests/unit

.PHONY: deploy-fixtures-integration test-integration-setup test-integration-all test-unit-all deploy-all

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
	echo "Running unit tests"SÓ 
	pytest $(UNIT_DIR)/ -v

deploy-all:
	echo "Deploying all infrastructure with .env variables"
ta loco	scripts/deploy_all.sh .env

test-e2e-all:
	echo "Running end-to-end tests"
	echo "Make sure your locastack is deployed with valid gemini key and IS_LOCAL_DEV is set to true"
	pytest tests/e2e -n 2 --dist loadscope -vs