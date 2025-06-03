import json
import urllib3
import os

def lambda_handler(event, context):
    html = f"""
    <html>
    <head><style>
      body {{ background: #f5f5f5; font-family: sans-serif; text-align: center; padding-top: 50px; }}
      button {{ padding: 10px 20px; font-size: 16px; }}
    </style></head>
    <body>
      <h1>{os.environ.get('ENV_NAME')} is currently hibernating</h1>
      <form action="/" method="post">
        <button type="submit">Wake Up</button>
      </form>
    </body></html>
    """
    return {
        "statusCode": 200,
        "headers": {"Content-Type": "text/html"},
        "body": html
    }
