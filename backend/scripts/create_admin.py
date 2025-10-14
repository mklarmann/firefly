#!/usr/bin/env python3
"""Create an admin user for the Web Activity Browser.

Usage:
    python scripts/create_admin.py --username admin --email admin@example.com --password <password>

Example:
    python scripts/create_admin.py --username admin --email admin@example.com --password secure123
"""
import sys
import argparse
import os
from pathlib import Path

# Add parent directory to Python path
backend_dir = Path(__file__).parent.parent
sys.path.insert(0, str(backend_dir))

from app.core.config import get_settings
from app.core.permissions_db import PermissionsDB


def main():
    """Create an admin user."""
    parser = argparse.ArgumentParser(description="Create an admin user")
    parser.add_argument("--username", required=True, help="Admin username")
    parser.add_argument("--email", required=True, help="Admin email")
    parser.add_argument("--password", required=True, help="Admin password")

    args = parser.parse_args()

    # Get settings
    settings = get_settings()

    # Initialize permissions database
    permissions_db = PermissionsDB(settings.BRIGHTWAY2_DIR)

    try:
        # Check if user already exists
        existing = permissions_db.get_user_by_username(args.username)
        if existing:
            print(f"❌ Error: User '{args.username}' already exists")
            sys.exit(1)

        # Create admin user
        user_id = permissions_db.create_user(
            username=args.username,
            email=args.email,
            password=args.password,
            is_admin=True
        )

        print(f"✅ Admin user created successfully!")
        print(f"   User ID: {user_id}")
        print(f"   Username: {args.username}")
        print(f"   Email: {args.email}")
        print(f"   Admin: Yes")
        print(f"\nDatabase location: {permissions_db.db_path}")

    except Exception as e:
        print(f"❌ Error creating admin user: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
