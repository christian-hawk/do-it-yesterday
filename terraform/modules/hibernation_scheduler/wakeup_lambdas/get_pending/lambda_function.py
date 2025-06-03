def lambda_handler(event, context):
    html = """
    <html>
    <head><style>
      body { background: #fff8dc; font-family: sans-serif; text-align: center; padding-top: 50px; }
    </style></head>
    <body>
      <h2>Environment is waking up. Please wait...</h2>
    </body></html>
    """
    return {
        "statusCode": 200,
        "headers": {"Content-Type": "text/html"},
        "body": html
    }
