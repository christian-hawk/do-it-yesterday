FROM python:3.13-slim

RUN apt-get update && apt-get install -y curl jq \
    && curl -s https://ngrok-agent.s3.amazonaws.com/ngrok.asc | tee /etc/apt/trusted.gpg.d/ngrok.asc >/dev/null \
    && echo "deb https://ngrok-agent.s3.amazonaws.com buster main" | tee /etc/apt/sources.list.d/ngrok.list \
    && apt-get update && apt-get install -y ngrok \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY tests/e2e/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Only tests 
COPY tests/e2e/ ./tests/e2e/
COPY tests/__init__.py ./tests/

COPY tests/e2e/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]
