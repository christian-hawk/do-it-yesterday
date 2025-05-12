# ZenQMS CLI

A command-line interface for interacting with the ZenQMS API.

## Features

- Search for documents
- Search for users and list all users
- Get details of specific users
- List issue categories
- List issues in a category
- Get issue details
- Get issue current stage
- Get issue assignees
- Get issue custom fields
- Get recently modified issues

## Installation

1. Clone this repository
2. Install the required dependencies:

```bash
pip install -r requirements.txt
```
Or install them individually:
```bash
pip install python-dotenv requests
```

3. Create a `.env` file with your ZenQMS API token:

```
ZENQMS_API_TOKEN=your_api_token_here
```

You can copy the provided `.env.example` file:
```bash
cp .env.example .env
# Then edit .env to add your token
```

## Usage

### Search for documents

```bash
python zenqms_cli.py docs [-q QUERY] [-l LIMIT]
```

### List users or search for users

```bash
python zenqms_cli.py users [-q QUERY] [-l LIMIT]
```

### Get user details

```bash
python zenqms_cli.py user USER_ID
```

### List issue categories

```bash
python zenqms_cli.py issue-categories
```

### List issues in a category

```bash
python zenqms_cli.py category-issues CATEGORY_ID
```

### Get issue details

```bash
python zenqms_cli.py issue CATEGORY_ID ITEM_ID
```

### Get issue current stage

```bash
python zenqms_cli.py issue-stage CATEGORY_ID ITEM_ID
```

### Get issue assignees

```bash
python zenqms_cli.py issue-assignees CATEGORY_ID ITEM_ID
```

### Get issue custom field

```bash
python zenqms_cli.py issue-field CATEGORY_ID ITEM_ID CUSTOM_FIELD_ID
```

### Get recently modified issues

```bash
python zenqms_cli.py recent-issues CATEGORY_ID MINUTES
```

## Examples

```bash
# Search for documents containing "SOP"
python zenqms_cli.py docs -q "SOP"

# List all users (up to default limit)
python zenqms_cli.py users

# Search for users with "john" in their name or email
python zenqms_cli.py users -q "john"

# Get details for a specific user
python zenqms_cli.py user 12345

# List all issue categories
python zenqms_cli.py issue-categories

# List all issues in category with ID "abc123"
python zenqms_cli.py category-issues abc123

# Get details of issue with ID "456" in category "abc123"
python zenqms_cli.py issue abc123 456

# Get current stage of issue with ID "456" in category "abc123"
python zenqms_cli.py issue-stage abc123 456

# Get assignees of issue with ID "456" in category "abc123"
python zenqms_cli.py issue-assignees abc123 456

# Get custom field with ID "field789" for issue with ID "456" in category "abc123"
python zenqms_cli.py issue-field abc123 456 field789

# Get issues in category "abc123" that were modified in the last 60 minutes
python zenqms_cli.py recent-issues abc123 60
```

## API Documentation

For more information about the ZenQMS API, see:
https://public-api.zenqms.com/api-docs/v1/#/