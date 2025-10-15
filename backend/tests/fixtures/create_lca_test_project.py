"""Create LCA-ready test project with remote biosphere for calculation testing."""
import bw2data as bd
import bw2io
from bw2io.remote import install_project


LCA_TEST_PROJECT_NAME = "test_lca_calculations"
REMOTE_BIOSPHERE = "ecoinvent-3.10-biosphere"


def create_lca_test_project(force_recreate: bool = False) -> None:
    """
    Create a test project with remote biosphere and example activities for LCA.

    This creates:
    - Ecoinvent 3.10 biosphere database (with ~4,000 flows and LCIA methods)
    - Example energy activities with realistic exchanges
    - Ready for LCA calculations

    Args:
        force_recreate: If True, delete and recreate if project exists
    """
    # Check if project exists
    if LCA_TEST_PROJECT_NAME in bd.projects:
        if force_recreate:
            print(f"Deleting existing project '{LCA_TEST_PROJECT_NAME}'...")
            bd.projects.delete_project(LCA_TEST_PROJECT_NAME, delete_dir=True)
        else:
            print(f"✅ LCA test project '{LCA_TEST_PROJECT_NAME}' already exists")
            return

    print(f"Creating LCA test project '{LCA_TEST_PROJECT_NAME}'...")
    print("  This may take 1-2 minutes on first run (downloading biosphere data)...")

    # Install remote biosphere project
    # This downloads and installs the ecoinvent 3.10 biosphere database
    # including ~4,000 biosphere flows and LCIA methods
    print(f"  Installing remote project '{REMOTE_BIOSPHERE}'...")
    install_project(REMOTE_BIOSPHERE, LCA_TEST_PROJECT_NAME, overwrite_existing=True)

    # Switch to the newly created project
    bd.projects.set_current(LCA_TEST_PROJECT_NAME)

    # Get the installed biosphere database name
    # Remote projects typically create a database called "biosphere3"
    biosphere_db = "biosphere3"

    if biosphere_db not in bd.databases:
        print(f"⚠️  Warning: Expected biosphere database '{biosphere_db}' not found")
        print(f"   Available databases: {list(bd.databases)}")
        # Use the first available database as biosphere
        biosphere_db = list(bd.databases)[0]
        print(f"   Using '{biosphere_db}' as biosphere database")

    # Get some common biosphere flows for our example activities
    bio_db = bd.Database(biosphere_db)

    # Find CO2 emission flow (most common biosphere flow)
    co2_flow = None
    for flow in bio_db:
        if (
            "carbon dioxide" in flow["name"].lower()
            and flow.get("type") == "emission"
            and "air" in str(flow.get("categories", [])).lower()
        ):
            co2_flow = flow
            break

    if not co2_flow:
        print(f"⚠️  Warning: Could not find CO2 emission flow in biosphere")
        # Use any biosphere flow for testing
        co2_flow = list(bio_db)[0]

    print(f"  Found biosphere flow: {co2_flow['name']}")

    # Create example energy database with realistic activities
    print("  Creating example energy activities...")
    bd.Database("example_energy").write(
        {
            ("example_energy", "electricity_coal"): {
                "name": "Electricity production, coal power plant",
                "unit": "kWh",
                "location": "US",
                "exchanges": [
                    {
                        "amount": 1.0,
                        "input": ("example_energy", "electricity_coal"),
                        "type": "production",
                        "unit": "kWh",
                    },
                    {
                        "amount": 1.2,  # kg CO2 per kWh (high carbon)
                        "input": (co2_flow["database"], co2_flow["code"]),
                        "type": "biosphere",
                        "unit": "kg",
                    },
                ],
            },
            ("example_energy", "electricity_solar"): {
                "name": "Electricity production, solar photovoltaic",
                "unit": "kWh",
                "location": "US",
                "exchanges": [
                    {
                        "amount": 1.0,
                        "input": ("example_energy", "electricity_solar"),
                        "type": "production",
                        "unit": "kWh",
                    },
                    {
                        "amount": 0.05,  # kg CO2 per kWh (low carbon)
                        "input": (co2_flow["database"], co2_flow["code"]),
                        "type": "biosphere",
                        "unit": "kg",
                    },
                ],
            },
            ("example_energy", "electricity_grid_mix"): {
                "name": "Electricity, grid mix (50% coal, 50% solar)",
                "unit": "kWh",
                "location": "US",
                "exchanges": [
                    {
                        "amount": 1.0,
                        "input": ("example_energy", "electricity_grid_mix"),
                        "type": "production",
                        "unit": "kWh",
                    },
                    {
                        "amount": 0.5,
                        "input": ("example_energy", "electricity_coal"),
                        "type": "technosphere",
                        "unit": "kWh",
                    },
                    {
                        "amount": 0.5,
                        "input": ("example_energy", "electricity_solar"),
                        "type": "technosphere",
                        "unit": "kWh",
                    },
                ],
            },
        }
    )

    # Verify creation
    databases = list(bd.databases)
    total_activities = sum(len(bd.Database(db)) for db in databases)

    print(f"✅ Created LCA test project '{LCA_TEST_PROJECT_NAME}'")
    print(f"   Databases: {databases}")
    print(f"   Total activities: {total_activities}")
    print(f"   - {biosphere_db}: {len(bd.Database(biosphere_db))} flows")
    print(f"   - example_energy: {len(bd.Database('example_energy'))} activities")

    # Check LCIA methods
    methods = bd.methods
    print(f"   LCIA methods available: {len(methods)}")
    if methods:
        print(f"   Example method: {list(methods)[0]}")


def verify_lca_test_project() -> bool:
    """
    Verify LCA test project has expected structure.

    Returns:
        True if project is valid, False otherwise
    """
    try:
        # Check project exists
        if LCA_TEST_PROJECT_NAME not in bd.projects:
            print(f"❌ LCA test project '{LCA_TEST_PROJECT_NAME}' not found")
            return False

        bd.projects.set_current(LCA_TEST_PROJECT_NAME)

        # Check databases exist
        if "example_energy" not in bd.databases:
            print(f"❌ Database 'example_energy' not found")
            return False

        # Check we have a biosphere database
        bio_databases = [
            db for db in bd.databases if "biosphere" in db.lower()
        ]
        if not bio_databases:
            print(f"❌ No biosphere database found")
            return False

        # Check we have LCIA methods
        if not bd.methods:
            print(f"❌ No LCIA methods found")
            return False

        # Check example activities exist
        example_db = bd.Database("example_energy")
        if len(example_db) != 3:
            print(f"❌ Expected 3 activities in example_energy, found {len(example_db)}")
            return False

        print(f"✅ LCA test project verification passed")
        return True

    except Exception as e:
        print(f"❌ Verification error: {e}")
        return False


if __name__ == "__main__":
    """Run standalone to create LCA test project."""
    import sys

    force = "--force" in sys.argv or "-f" in sys.argv
    verify = "--verify" in sys.argv or "-v" in sys.argv

    if verify:
        verify_lca_test_project()
    else:
        create_lca_test_project(force_recreate=force)
        verify_lca_test_project()
