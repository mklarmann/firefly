"""Create minimal Brightway test project for automated testing."""

import bw2data as bd
from typing import Optional


TEST_PROJECT_NAME = "test_web_browser"
TEST_DATA_VERSION = "1.0.0"


def create_minimal_test_project(force_recreate: bool = False) -> None:
    """
    Create a minimal brightway project with known, predictable data.

    This creates:
    - 1 biosphere database with 3 flows
    - 1 foreground database with 3 activities
    - Known exchanges with predictable values

    Fast to create (~1 second), fast to test against, reproducible.

    Args:
        force_recreate: If True, delete and recreate if project exists
    """
    # Check if project exists
    if TEST_PROJECT_NAME in bd.projects:
        if force_recreate:
            print(f"Deleting existing project '{TEST_PROJECT_NAME}'...")
            bd.projects.delete_project(TEST_PROJECT_NAME, delete_dir=True)
        else:
            print(f"✅ Test project '{TEST_PROJECT_NAME}' already exists")
            return

    # Create and switch to test project
    bd.projects.set_current(TEST_PROJECT_NAME)

    print(f"Creating test project '{TEST_PROJECT_NAME}'...")

    # Create biosphere database (elementary flows)
    print("  Creating biosphere database...")
    bd.Database("test_biosphere").write(
        {
            ("test_biosphere", "co2"): {
                "name": "Carbon dioxide",
                "unit": "kg",
                "type": "emission",
                "categories": ("air",),
            },
            ("test_biosphere", "ch4"): {
                "name": "Methane",
                "unit": "kg",
                "type": "emission",
                "categories": ("air",),
            },
            ("test_biosphere", "water"): {
                "name": "Water",
                "unit": "m3",
                "type": "resource",
                "categories": ("water",),
            },
        }
    )

    # Create foreground database (processes/activities)
    print("  Creating energy database...")
    bd.Database("test_energy").write(
        {
            ("test_energy", "electricity_grid"): {
                "name": "Electricity, grid mix",
                "unit": "kWh",
                "location": "US",
                "exchanges": [
                    {
                        "amount": 1.0,
                        "input": ("test_energy", "electricity_grid"),
                        "type": "production",
                        "unit": "kWh",
                    },
                    {
                        "amount": 0.5,
                        "input": ("test_energy", "electricity_coal"),
                        "type": "technosphere",
                        "unit": "kWh",
                    },
                    {
                        "amount": 0.5,
                        "input": ("test_energy", "electricity_solar"),
                        "type": "technosphere",
                        "unit": "kWh",
                    },
                    {
                        "amount": 0.8,
                        "input": ("test_biosphere", "co2"),
                        "type": "biosphere",
                        "unit": "kg",
                    },
                ],
            },
            ("test_energy", "electricity_coal"): {
                "name": "Electricity, coal power plant",
                "unit": "kWh",
                "location": "US",
                "exchanges": [
                    {
                        "amount": 1.0,
                        "input": ("test_energy", "electricity_coal"),
                        "type": "production",
                        "unit": "kWh",
                    },
                    {
                        "amount": 1.5,
                        "input": ("test_biosphere", "co2"),
                        "type": "biosphere",
                        "unit": "kg",
                    },
                    {
                        "amount": 0.05,
                        "input": ("test_biosphere", "water"),
                        "type": "biosphere",
                        "unit": "m3",
                    },
                ],
            },
            ("test_energy", "electricity_solar"): {
                "name": "Electricity, solar photovoltaic",
                "unit": "kWh",
                "location": "US",
                "exchanges": [
                    {
                        "amount": 1.0,
                        "input": ("test_energy", "electricity_solar"),
                        "type": "production",
                        "unit": "kWh",
                    },
                    {
                        "amount": 0.05,
                        "input": ("test_biosphere", "co2"),
                        "type": "biosphere",
                        "unit": "kg",
                    },
                ],
            },
        }
    )

    # Store metadata (skip if API doesn't support it in newer bw2data)
    try:
        bd.projects.current.update({"test_data_version": TEST_DATA_VERSION})
    except AttributeError:
        # Newer bw2data versions where current is a string, not a dict-like object
        pass

    # Verify creation
    databases = list(bd.databases)
    total_activities = sum(len(bd.Database(db)) for db in databases)

    print(f"✅ Created test project '{TEST_PROJECT_NAME}'")
    print(f"   Version: {TEST_DATA_VERSION}")
    print(f"   Databases: {databases}")
    print(f"   Total activities: {total_activities}")
    print(f"   - test_biosphere: {len(bd.Database('test_biosphere'))} flows")
    print(f"   - test_energy: {len(bd.Database('test_energy'))} activities")


def verify_test_project() -> bool:
    """
    Verify test project has expected structure.

    Returns:
        True if project is valid, False otherwise
    """
    try:
        # Check project exists
        if TEST_PROJECT_NAME not in bd.projects:
            print(f"❌ Test project '{TEST_PROJECT_NAME}' not found")
            return False

        bd.projects.set_current(TEST_PROJECT_NAME)

        # Check databases exist
        required_dbs = ["test_biosphere", "test_energy"]
        for db_name in required_dbs:
            if db_name not in bd.databases:
                print(f"❌ Database '{db_name}' not found")
                return False

        # Check database sizes
        if len(bd.Database("test_biosphere")) != 3:
            print(
                f"❌ test_biosphere should have 3 flows, has {len(bd.Database('test_biosphere'))}"
            )
            return False

        if len(bd.Database("test_energy")) != 3:
            print(f"❌ test_energy should have 3 activities, has {len(bd.Database('test_energy'))}")
            return False

        # Check key activities exist
        key_activities = [
            ("test_energy", "electricity_coal"),
            ("test_energy", "electricity_solar"),
            ("test_energy", "electricity_grid"),
        ]

        for key in key_activities:
            if key not in bd.Database("test_energy"):
                print(f"❌ Activity {key} not found")
                return False

        print(f"✅ Test project verification passed")
        return True

    except Exception as e:
        print(f"❌ Verification error: {e}")
        return False


def get_test_project_info() -> dict:
    """Get information about the test project."""
    if TEST_PROJECT_NAME not in bd.projects:
        return {"exists": False}

    bd.projects.set_current(TEST_PROJECT_NAME)

    try:
        version = bd.projects.current.get("test_data_version", "unknown")
    except AttributeError:
        version = TEST_DATA_VERSION

    return {
        "exists": True,
        "name": TEST_PROJECT_NAME,
        "version": version,
        "databases": list(bd.databases),
        "total_activities": sum(len(bd.Database(db)) for db in bd.databases),
    }


if __name__ == "__main__":
    """Run standalone to create test project."""
    import sys

    force = "--force" in sys.argv or "-f" in sys.argv
    verify = "--verify" in sys.argv or "-v" in sys.argv
    info = "--info" in sys.argv or "-i" in sys.argv

    if info:
        print("Test project info:")
        print(get_test_project_info())
    elif verify:
        verify_test_project()
    else:
        create_minimal_test_project(force_recreate=force)
        verify_test_project()
