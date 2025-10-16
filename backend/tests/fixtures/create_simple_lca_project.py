"""Create simple LCA test project with manual LCIA method."""

import bw2data as bd


SIMPLE_LCA_PROJECT_NAME = "test_simple_lca"


def create_simple_lca_project(force_recreate: bool = False) -> None:
    """
    Create a simple test project with manual LCIA method for testing.

    This creates:
    - Biosphere database with CO2 emission flow
    - Example energy activities with CO2 emissions
    - Simple IPCC-like GWP method with CO2 characterization factor of 1.0

    Args:
        force_recreate: If True, delete and recreate if project exists
    """
    # Check if project exists
    if SIMPLE_LCA_PROJECT_NAME in bd.projects:
        if force_recreate:
            print(f"Deleting existing project '{SIMPLE_LCA_PROJECT_NAME}'...")
            bd.projects.delete_project(SIMPLE_LCA_PROJECT_NAME, delete_dir=True)
        else:
            print(f"✅ Simple LCA test project '{SIMPLE_LCA_PROJECT_NAME}' already exists")
            return

    print(f"Creating simple LCA test project '{SIMPLE_LCA_PROJECT_NAME}'...")

    # Create the project
    bd.projects.set_current(SIMPLE_LCA_PROJECT_NAME)

    # Create biosphere database with CO2 flow
    print("  Creating biosphere database...")
    bd.Database("test_biosphere").write(
        {
            ("test_biosphere", "co2_emission"): {
                "name": "Carbon dioxide, fossil",
                "unit": "kg",
                "type": "emission",
                "categories": ("air", "unspecified"),
            }
        }
    )

    # Create example energy database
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
                        "input": ("test_biosphere", "co2_emission"),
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
                        "input": ("test_biosphere", "co2_emission"),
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

    # Create simple IPCC 2021 GWP100 method
    # CO2 has a GWP of 1.0 (reference substance)
    print("  Creating IPCC 2021 GWP100 method...")
    method_key = ("IPCC 2021", "climate change", "GWP100")

    method = bd.Method(method_key)
    method.register(
        unit="kg CO2-Eq",
        description="IPCC 2021 climate change GWP100 (simplified for testing)",
    )
    method.write(
        [
            (("test_biosphere", "co2_emission"), 1.0),  # CO2 characterization factor = 1
        ]
    )

    # Verify creation
    databases = list(bd.databases)
    methods = list(bd.methods)

    print(f"✅ Created simple LCA test project '{SIMPLE_LCA_PROJECT_NAME}'")
    print(f"   Databases: {databases}")
    print(f"   - test_biosphere: {len(bd.Database('test_biosphere'))} flows")
    print(f"   - example_energy: {len(bd.Database('example_energy'))} activities")
    print(f"   LCIA methods: {len(methods)}")
    print(f"   Method: {method_key}")


if __name__ == "__main__":
    """Run standalone to create simple LCA test project."""
    import sys

    force = "--force" in sys.argv or "-f" in sys.argv
    create_simple_lca_project(force_recreate=force)
