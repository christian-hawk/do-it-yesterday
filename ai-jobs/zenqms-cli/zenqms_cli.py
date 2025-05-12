#!/usr/bin/env python3
"""
ZenQMS CLI - A command-line interface for interacting with ZenQMS API.
"""
import argparse
import os
import sys
import json
from dotenv import load_dotenv
import requests

# Load environment variables from .env file
load_dotenv()

# ZenQMS API configuration
API_TOKEN = os.getenv("ZENQMS_API_TOKEN")
API_BASE_URL = "https://public-api.zenqms.com"

def validate_token():
    """Validate that the API token is available"""
    if not API_TOKEN:
        print("Error: ZenQMS API token not found in environment variables.")
        print("Please set ZENQMS_API_TOKEN in your .env file.")
        sys.exit(1)

def get_headers():
    """Return headers for API requests"""
    headers = {
        "Authorization": f"Bearer {API_TOKEN}",
        "Accept": "application/json",
        "Content-Type": "application/json"
    }
    print(f"Using API token: {API_TOKEN[:5]}...{API_TOKEN[-5:] if API_TOKEN and len(API_TOKEN) > 10 else '***'}")
    print(f"Headers: {json.dumps(headers, indent=2)}")
    return headers

def search_documents(args):
    """Search for documents in ZenQMS"""
    validate_token()

    # Build query parameters
    params = {}
    if args.query:
        params["q"] = args.query
    if args.limit:
        params["limit"] = args.limit

    try:
        response = requests.get(
            f"{API_BASE_URL}/v1/documents",
            headers=get_headers(),
            params=params
        )
        response.raise_for_status()
        
        documents = response.json()
        print(json.dumps(documents, indent=2))
        print(f"Found {len(documents)} documents")
        
    except requests.exceptions.RequestException as e:
        print(f"Error searching documents: {e}")
        if hasattr(e, 'response') and e.response is not None:
            print("\nResponse details:")
            print(f"Status code: {e.response.status_code}")
            print(f"Headers: {e.response.headers}")
            try:
                print(f"Response body: {e.response.text}")
            except:
                print("Could not decode response body")
        sys.exit(1)

def list_users(args):
    """List all users or search for users in ZenQMS"""
    validate_token()

    # Build query parameters
    params = {}
    if args.query:
        params["q"] = args.query
    if args.limit:
        params["limit"] = args.limit

    try:
        response = requests.get(
            f"{API_BASE_URL}/v1/users",
            headers=get_headers(),
            params=params
        )
        response.raise_for_status()
        
        users = response.json()
        print(json.dumps(users, indent=2))
        print(f"Found {len(users)} users")
        
    except requests.exceptions.RequestException as e:
        print(f"Error listing users: {e}")
        if hasattr(e, 'response') and e.response is not None:
            print("\nResponse details:")
            print(f"Status code: {e.response.status_code}")
            print(f"Headers: {e.response.headers}")
            try:
                print(f"Response body: {e.response.text}")
            except:
                print("Could not decode response body")
        sys.exit(1)

def get_user_details(args):
    """Get details of a specific user"""
    validate_token()

    if not args.user_id:
        print("Error: User ID is required")
        sys.exit(1)

    try:
        response = requests.get(
            f"{API_BASE_URL}/v1/users/{args.user_id}",
            headers=get_headers()
        )
        response.raise_for_status()
        
        user = response.json()
        print(json.dumps(user, indent=2))
        
    except requests.exceptions.RequestException as e:
        print(f"Error getting user details: {e}")
        if hasattr(e, 'response') and e.response is not None:
            print("\nResponse details:")
            print(f"Status code: {e.response.status_code}")
            print(f"Headers: {e.response.headers}")
            try:
                print(f"Response body: {e.response.text}")
            except:
                print("Could not decode response body")
        sys.exit(1)

def list_issue_categories(args):
    """Get list of all issue categories"""
    validate_token()

    try:
        response = requests.get(
            f"{API_BASE_URL}/v1/issues",
            headers=get_headers()
        )
        response.raise_for_status()

        categories = response.json()
        print(json.dumps(categories, indent=2))
        print(f"Found {len(categories)} issue categories")

    except requests.exceptions.RequestException as e:
        print(f"Error listing issue categories: {e}")
        if hasattr(e, 'response') and e.response is not None:
            print("\nResponse details:")
            print(f"Status code: {e.response.status_code}")
            print(f"Headers: {e.response.headers}")
            try:
                print(f"Response body: {e.response.text}")
            except:
                print("Could not decode response body")
        sys.exit(1)

def list_category_issues(args):
    """Get list of all issues in a specific category"""
    validate_token()

    if not args.category_id:
        print("Error: Category ID is required")
        sys.exit(1)

    try:
        response = requests.get(
            f"{API_BASE_URL}/v1/issues/{args.category_id}/items",
            headers=get_headers()
        )
        response.raise_for_status()

        issues = response.json()
        print(json.dumps(issues, indent=2))
        print(f"Found {len(issues)} issues in category '{args.category_id}'")

    except requests.exceptions.RequestException as e:
        print(f"Error listing category issues: {e}")
        if hasattr(e, 'response') and e.response is not None:
            print("\nResponse details:")
            print(f"Status code: {e.response.status_code}")
            print(f"Headers: {e.response.headers}")
            try:
                print(f"Response body: {e.response.text}")
            except:
                print("Could not decode response body")
        sys.exit(1)

def get_issue_details(args):
    """Get details of a specific issue"""
    validate_token()

    if not args.category_id or not args.item_id:
        print("Error: Both category ID and item ID are required")
        sys.exit(1)

    try:
        response = requests.get(
            f"{API_BASE_URL}/v1/issues/{args.category_id}/item/{args.item_id}",
            headers=get_headers()
        )
        response.raise_for_status()

        issue = response.json()
        print(json.dumps(issue, indent=2))

    except requests.exceptions.RequestException as e:
        print(f"Error getting issue details: {e}")
        if hasattr(e, 'response') and e.response is not None:
            print("\nResponse details:")
            print(f"Status code: {e.response.status_code}")
            print(f"Headers: {e.response.headers}")
            try:
                print(f"Response body: {e.response.text}")
            except:
                print("Could not decode response body")
        sys.exit(1)

def get_issue_current_stage(args):
    """Get issue's current stage"""
    validate_token()

    if not args.category_id or not args.item_id:
        print("Error: Both category ID and item ID are required")
        sys.exit(1)

    try:
        response = requests.get(
            f"{API_BASE_URL}/v1/issues/{args.category_id}/item/{args.item_id}/current-stage",
            headers=get_headers()
        )
        response.raise_for_status()

        stage = response.json()
        print(json.dumps(stage, indent=2))

    except requests.exceptions.RequestException as e:
        print(f"Error getting issue stage: {e}")
        if hasattr(e, 'response') and e.response is not None:
            print("\nResponse details:")
            print(f"Status code: {e.response.status_code}")
            print(f"Headers: {e.response.headers}")
            try:
                print(f"Response body: {e.response.text}")
            except:
                print("Could not decode response body")
        sys.exit(1)

def get_issue_assignees(args):
    """Get issue's current stage user assignees"""
    validate_token()

    if not args.category_id or not args.item_id:
        print("Error: Both category ID and item ID are required")
        sys.exit(1)

    try:
        response = requests.get(
            f"{API_BASE_URL}/v1/issues/{args.category_id}/item/{args.item_id}/current-stage-assignees",
            headers=get_headers()
        )
        response.raise_for_status()

        assignees = response.json()
        print(json.dumps(assignees, indent=2))
        print(f"Found {len(assignees)} assignees")

    except requests.exceptions.RequestException as e:
        print(f"Error getting issue assignees: {e}")
        if hasattr(e, 'response') and e.response is not None:
            print("\nResponse details:")
            print(f"Status code: {e.response.status_code}")
            print(f"Headers: {e.response.headers}")
            try:
                print(f"Response body: {e.response.text}")
            except:
                print("Could not decode response body")
        sys.exit(1)

def get_issue_custom_field(args):
    """Get issue's custom field"""
    validate_token()

    if not args.category_id or not args.item_id or not args.custom_field_id:
        print("Error: Category ID, item ID, and custom field ID are all required")
        sys.exit(1)

    try:
        response = requests.get(
            f"{API_BASE_URL}/v1/issues/{args.category_id}/item/{args.item_id}/custom-field/{args.custom_field_id}",
            headers=get_headers()
        )
        response.raise_for_status()

        custom_field = response.json()
        print(json.dumps(custom_field, indent=2))

    except requests.exceptions.RequestException as e:
        print(f"Error getting issue custom field: {e}")
        if hasattr(e, 'response') and e.response is not None:
            print("\nResponse details:")
            print(f"Status code: {e.response.status_code}")
            print(f"Headers: {e.response.headers}")
            try:
                print(f"Response body: {e.response.text}")
            except:
                print("Could not decode response body")
        sys.exit(1)

def get_recently_modified_issues(args):
    """Get the list of issues modified in the last few minutes"""
    validate_token()

    if not args.category_id or not args.minutes:
        print("Error: Both category ID and minutes are required")
        sys.exit(1)

    try:
        response = requests.get(
            f"{API_BASE_URL}/v1/issues/{args.category_id}/last-modified-items/{args.minutes}",
            headers=get_headers()
        )
        response.raise_for_status()

        issues = response.json()
        print(json.dumps(issues, indent=2))
        print(f"Found {len(issues)} issues modified in the last {args.minutes} minutes")

    except requests.exceptions.RequestException as e:
        print(f"Error getting recently modified issues: {e}")
        if hasattr(e, 'response') and e.response is not None:
            print("\nResponse details:")
            print(f"Status code: {e.response.status_code}")
            print(f"Headers: {e.response.headers}")
            try:
                print(f"Response body: {e.response.text}")
            except:
                print("Could not decode response body")
        sys.exit(1)

def main():
    """Main entry point for the ZenQMS CLI"""
    parser = argparse.ArgumentParser(description="ZenQMS CLI - A command-line interface for ZenQMS API")
    subparsers = parser.add_subparsers(dest="command", help="Commands")

    # Document search command
    docs_parser = subparsers.add_parser("docs", help="Search for documents")
    docs_parser.add_argument("-q", "--query", help="Search query")
    docs_parser.add_argument("-l", "--limit", type=int, help="Limit number of results")
    docs_parser.set_defaults(func=search_documents)

    # List users command
    users_parser = subparsers.add_parser("users", help="List all users or search for users")
    users_parser.add_argument("-q", "--query", help="Search query")
    users_parser.add_argument("-l", "--limit", type=int, help="Limit number of results")
    users_parser.set_defaults(func=list_users)

    # Get user details command
    user_parser = subparsers.add_parser("user", help="Get details of a specific user")
    user_parser.add_argument("user_id", help="User ID")
    user_parser.set_defaults(func=get_user_details)

    # Issues management commands

    # List issue categories
    issue_categories_parser = subparsers.add_parser("issue-categories", help="List all issue categories")
    issue_categories_parser.set_defaults(func=list_issue_categories)

    # List issues in a category
    category_issues_parser = subparsers.add_parser("category-issues", help="List all issues in a specific category")
    category_issues_parser.add_argument("category_id", help="Category ID")
    category_issues_parser.set_defaults(func=list_category_issues)

    # Get issue details
    issue_parser = subparsers.add_parser("issue", help="Get details of a specific issue")
    issue_parser.add_argument("category_id", help="Category ID")
    issue_parser.add_argument("item_id", help="Issue/Item ID")
    issue_parser.set_defaults(func=get_issue_details)

    # Get issue current stage
    issue_stage_parser = subparsers.add_parser("issue-stage", help="Get issue's current stage")
    issue_stage_parser.add_argument("category_id", help="Category ID")
    issue_stage_parser.add_argument("item_id", help="Issue/Item ID")
    issue_stage_parser.set_defaults(func=get_issue_current_stage)

    # Get issue assignees
    issue_assignees_parser = subparsers.add_parser("issue-assignees", help="Get issue's current stage user assignees")
    issue_assignees_parser.add_argument("category_id", help="Category ID")
    issue_assignees_parser.add_argument("item_id", help="Issue/Item ID")
    issue_assignees_parser.set_defaults(func=get_issue_assignees)

    # Get issue custom field
    issue_field_parser = subparsers.add_parser("issue-field", help="Get issue's custom field")
    issue_field_parser.add_argument("category_id", help="Category ID")
    issue_field_parser.add_argument("item_id", help="Issue/Item ID")
    issue_field_parser.add_argument("custom_field_id", help="Custom Field ID")
    issue_field_parser.set_defaults(func=get_issue_custom_field)

    # Get recently modified issues
    recent_issues_parser = subparsers.add_parser("recent-issues", help="Get issues modified in the last few minutes")
    recent_issues_parser.add_argument("category_id", help="Category ID")
    recent_issues_parser.add_argument("minutes", type=int, help="Number of minutes to look back")
    recent_issues_parser.set_defaults(func=get_recently_modified_issues)
    
    # Parse arguments and call the appropriate function
    args = parser.parse_args()
    
    if not args.command:
        parser.print_help()
        sys.exit(0)
        
    args.func(args)

if __name__ == "__main__":
    main()