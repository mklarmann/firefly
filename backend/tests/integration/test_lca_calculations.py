"""Integration tests for LCA calculations using brightway_service."""

import pytest
import bw2data as bd
from app.services.brightway_service import BrightwayService
from tests.fixtures.create_simple_lca_project import (
    create_simple_lca_project,
    SIMPLE_LCA_PROJECT_NAME,
)


@pytest.fixture(scope="module")
def lca_test_project():
    """Set up simple LCA test project with biosphere and LCIA methods."""
    # Always recreate to ensure clean state (important for CI)
    create_simple_lca_project(force_recreate=True)

    # Switch to LCA test project
    bd.projects.set_current(SIMPLE_LCA_PROJECT_NAME)

    yield SIMPLE_LCA_PROJECT_NAME

    # Project persists for reuse in other tests


@pytest.fixture
def lca_service(lca_test_project):
    """Create brightway service instance for LCA test project."""
    service = BrightwayService()
    # Switch to LCA test project
    bd.projects.set_current(lca_test_project)
    service.initialize()
    return service


def test_ipcc_2021_gwp100_calculation_coal(lca_service):
    """Test IPCC 2021 GWP100 calculation for coal electricity."""
    # Coal power has 1.2 kg CO2 per kWh (see fixture)
    result = lca_service.calculate_lca(
        database="example_energy",
        code="electricity_coal",
        method=("IPCC 2021", "climate change", "GWP100"),
        amount=1.0,
    )

    # Validate result structure
    assert "score" in result
    assert "activity" in result
    assert "method" in result
    assert "amount" in result

    # Validate score is greater than 0 (coal has CO2 emissions)
    assert result["score"] > 0, f"Expected score > 0, got {result['score']}"

    # Validate activity info
    assert result["activity"]["database"] == "example_energy"
    assert result["activity"]["code"] == "electricity_coal"
    assert result["activity"]["name"] == "Electricity production, coal power plant"

    # Validate method
    assert result["method"] == ("IPCC 2021", "climate change", "GWP100")

    # Validate amount
    assert result["amount"] == 1.0

    # Check that score is approximately 1.2 (kg CO2)
    # Allow some tolerance for characterization factors
    assert result["score"] >= 1.0, f"Coal should have score >= 1.0, got {result['score']}"


def test_ipcc_2021_gwp100_calculation_solar(lca_service):
    """Test IPCC 2021 GWP100 calculation for solar electricity."""
    # Solar has 0.05 kg CO2 per kWh (much lower than coal)
    result = lca_service.calculate_lca(
        database="example_energy",
        code="electricity_solar",
        method=("IPCC 2021", "climate change", "GWP100"),
        amount=1.0,
    )

    # Validate score is greater than 0
    assert result["score"] > 0, f"Expected score > 0, got {result['score']}"

    # Solar should have much lower impact than coal
    coal_result = lca_service.calculate_lca(
        database="example_energy",
        code="electricity_coal",
        method=("IPCC 2021", "climate change", "GWP100"),
        amount=1.0,
    )

    assert result["score"] < coal_result["score"], "Solar should have lower impact than coal"


def test_ipcc_2021_gwp100_calculation_grid_mix(lca_service):
    """Test IPCC 2021 GWP100 calculation for grid mix."""
    # Grid mix is 50% coal + 50% solar
    result = lca_service.calculate_lca(
        database="example_energy",
        code="electricity_grid_mix",
        method=("IPCC 2021", "climate change", "GWP100"),
        amount=1.0,
    )

    # Validate score is greater than 0
    assert result["score"] > 0, f"Expected score > 0, got {result['score']}"

    # Get individual scores
    coal_result = lca_service.calculate_lca(
        database="example_energy",
        code="electricity_coal",
        method=("IPCC 2021", "climate change", "GWP100"),
        amount=1.0,
    )

    solar_result = lca_service.calculate_lca(
        database="example_energy",
        code="electricity_solar",
        method=("IPCC 2021", "climate change", "GWP100"),
        amount=1.0,
    )

    # Grid mix should be between solar and coal
    assert (
        solar_result["score"] < result["score"] < coal_result["score"]
    ), "Grid mix score should be between solar and coal"

    # Grid mix should be approximately average of coal and solar
    expected_score = (coal_result["score"] + solar_result["score"]) / 2
    # Allow 10% tolerance
    assert abs(result["score"] - expected_score) / expected_score < 0.1, (
        f"Grid mix score ({result['score']}) should be close to average "
        f"of coal and solar ({expected_score})"
    )


def test_lca_calculation_with_different_amounts(lca_service):
    """Test that LCA score scales linearly with amount."""
    # Calculate for 1 kWh
    result_1kwh = lca_service.calculate_lca(
        database="example_energy",
        code="electricity_coal",
        method=("IPCC 2021", "climate change", "GWP100"),
        amount=1.0,
    )

    # Calculate for 10 kWh
    result_10kwh = lca_service.calculate_lca(
        database="example_energy",
        code="electricity_coal",
        method=("IPCC 2021", "climate change", "GWP100"),
        amount=10.0,
    )

    # Score should scale linearly (10x amount = 10x score)
    assert abs(result_10kwh["score"] - result_1kwh["score"] * 10) < 0.01, (
        f"10 kWh score ({result_10kwh['score']}) should be 10x "
        f"1 kWh score ({result_1kwh['score']})"
    )
