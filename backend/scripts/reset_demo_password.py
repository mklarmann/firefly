#!/usr/bin/env python3
"""Reset demo user password to 'demo'."""
import os
import sys
import logging
import bcrypt

# Add parent directory to path to import app modules
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from app.core.permissions_db import PermissionsDB
from app.core.config import get_settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def main():
    """Reset demo user password."""
    settings = get_settings()

    # Get the actual BRIGHTWAY2_DIR (considering environment variables)
    bw_dir = os.environ.get('BRIGHTWAY2_DIR', settings.BRIGHTWAY2_DIR)
    # Remove trailing slash
    bw_dir = bw_dir.rstrip('/')
    # Remove the hash subdirectory if present (e.g., Base.095a1b43effec73955e31e790438de49)
    if 'Base.' in os.path.basename(bw_dir):
        bw_dir = os.path.dirname(bw_dir)
    logger.info(f"Using BRIGHTWAY2_DIR: {bw_dir}")

    # Initialize permissions database
    permissions_db = PermissionsDB(bw_dir)

    # Get demo user
    demo_user = permissions_db.get_user_by_username('demo')
    if not demo_user:
        logger.error("Demo user not found!")
        sys.exit(1)

    logger.info(f"Found demo user: id={demo_user['id']}, username={demo_user['username']}")

    # Update password to 'demo'
    new_password = 'demo'
    password_hash = bcrypt.hashpw(new_password.encode(), bcrypt.gensalt())

    with permissions_db.get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (password_hash, demo_user['id'])
        )

    logger.info(f"✅ Password for demo user reset to '{new_password}'")


if __name__ == '__main__':
    main()
