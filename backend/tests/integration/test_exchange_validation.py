"""Integration tests for exchange validation (biosphere vs technosphere)."""

import pytest
import bw2data as bd
from app.services.brightway_service import BrightwayService
from tests.fixtures.create_simple_lca_project import (
    create_simple_lca_project,
    SIMPLE_LCA_PROJECT_NAME,
)


@pytest.fixture(scope="module")
def exchange_test_project():
    """Set up simple LCA test project for exchange validation."""
    create_simple_lca_project(force_recreate=False)
    bd.projects.set_current(SIMPLE_LCA_PROJECT_NAME)
    yield SIMPLE_LCA_PROJECT_NAME


@pytest.fixture
def service(exchange_test_project):
    """Create brightway service instance."""
    service = BrightwayService()
    bd.projects.set_current(exchange_test_project)
    service.initialize()
    return service


def test_biosphere_flow_added_as_biosphere_exchange_succeeds(service):
    """Test that biosphere flow can be added as biosphere exchange (VALID)."""
    # This should succeed: biosphere flow + biosphere exchange type
    result = service.add_exchange_to_activity(
        target_database="example_energy",
        target_code="electricity_coal",
        input_database="test_biosphere",
        input_code="co2_emission",
        amount=5.0,
        exchange_type="biosphere",
    )

    assert result["success"] is True
    assert "biosphere" in result["message"].lower() or "sub-activity" in result["message"].lower()


def test_biosphere_flow_added_as_technosphere_fails(service):
    """Test that biosphere flow CANNOT be added as technosphere exchange (INVALID)."""
    # This should fail: biosphere flow + technosphere exchange type
    with pytest.raises(ValueError) as exc_info:
        service.add_exchange_to_activity(
            target_database="example_energy",
            target_code="electricity_solar",
            input_database="test_biosphere",
            input_code="co2_emission",
            amount=1.0,
            exchange_type="technosphere",
        )

    error_msg = str(exc_info.value)
    assert "biosphere flow" in error_msg.lower()
    assert "emission" in error_msg.lower()
    assert "biosphere" in error_msg.lower()
    assert "technosphere" in error_msg.lower()


def test_biosphere_flow_added_as_production_fails(service):
    """Test that biosphere flow CANNOT be added as production exchange (INVALID)."""
    # This should fail: biosphere flow + production exchange type
    with pytest.raises(ValueError) as exc_info:
        service.add_exchange_to_activity(
            target_database="example_energy",
            target_code="electricity_grid_mix",
            input_database="test_biosphere",
            input_code="co2_emission",
            amount=1.0,
            exchange_type="production",
        )

    error_msg = str(exc_info.value)
    assert "biosphere flow" in error_msg.lower()
    assert "biosphere" in error_msg.lower()


def test_technosphere_activity_added_as_biosphere_fails(service):
    """Test that technosphere activity CANNOT be added as biosphere exchange (INVALID)."""
    # This should fail: technosphere activity + biosphere exchange type
    with pytest.raises(ValueError) as exc_info:
        service.add_exchange_to_activity(
            target_database="example_energy",
            target_code="electricity_grid_mix",
            input_database="example_energy",
            input_code="electricity_coal",
            amount=1.0,
            exchange_type="biosphere",
        )

    error_msg = str(exc_info.value)
    assert "biosphere exchange" in error_msg.lower()
    assert "only biosphere flows" in error_msg.lower()


def test_technosphere_activity_added_as_technosphere_succeeds(service):
    """Test that technosphere activity can be added as technosphere exchange (VALID)."""
    # This should succeed: technosphere activity + technosphere exchange type
    result = service.add_exchange_to_activity(
        target_database="example_energy",
        target_code="electricity_grid_mix",
        input_database="example_energy",
        input_code="electricity_coal",
        amount=0.75,
        exchange_type="technosphere",
    )

    assert result["success"] is True


def test_technosphere_activity_added_as_production_succeeds(service):
    """Test that technosphere activity can be added as production exchange (VALID)."""
    # This should succeed: technosphere activity + production exchange type
    result = service.add_exchange_to_activity(
        target_database="example_energy",
        target_code="electricity_solar",
        input_database="example_energy",
        input_code="electricity_solar",
        amount=1.0,
        exchange_type="production",
    )

    assert result["success"] is True
