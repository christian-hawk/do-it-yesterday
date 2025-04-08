FROM python:3.11-slim

WORKDIR /app

COPY . .
RUN pip install --no-cache-dir -r requirements.txt
RUN chmod +x run.sh

EXPOSE 8000

ENTRYPOINT ["./run.sh"]