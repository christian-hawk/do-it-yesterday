SHELL := /bin/bash

INTEGRATION_ENV := set -a && source .env.integration.test && set +a
INTEGRATION_DIR := tests/integration
UNIT_DIR := tests/unit

.PHONY: deploy-fixtures test-integration-setup test-integration-all test-unit-all deploy-all

deploy-fixtures:
	echo "Deploying all infrastructure"
	$(INTEGRATION_ENV) && scripts/deploy_all.sh
	echo "Uploading fixtures"
	$(INTEGRATION_ENV) && tests/fixtures/upload_fixtures.sh

test-integration-setup: deploy-fixtures

test-integration-all: deploy-fixtures
	echo "Running integration tests"
	$(INTEGRATION_ENV) && pytest $(INTEGRATION_DIR)/ -v

test-unit-all:
	echo "Running unit tests"
	pytest $(UNIT_DIR)/ -v

deploy-all:
	echo "Deploying all infrastructure with .env variables"
	$(INTEGRATION_ENV) && scripts/deploy_all.sh