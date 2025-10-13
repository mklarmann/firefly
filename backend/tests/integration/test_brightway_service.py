"""Integration tests for Brightway service."""
import pytest
import bw2data as bd
from app.services.brightway_service import BrightwayService


@pytest.fixture
def service(test_project):
    """Create a fresh service instance for each test."""
    service = BrightwayService()
    service.initialize()
    return service


def test_get_databases(service):
    """Test service can read databases from test project."""
    databases = service.get_databases()

    assert len(databases) == 2
    assert any(db["name"] == "test_energy" for db in databases)
    assert any(db["name"] == "test_biosphere" for db in databases)

    # Check structure
    energy_db = next(db for db in databases if db["name"] == "test_energy")
    assert energy_db["num_activities"] == 3
    assert isinstance(energy_db["depends"], list)
    assert isinstance(energy_db["backend"], str)


def test_get_activities_pagination(service):
    """Test pagination with known test data."""
    result = service.get_activities(
        database_name="test_energy",
        offset=0,
        limit=2
    )

    assert len(result["activities"]) == 2
    assert result["pagination"]["total"] == 3  # We know we created 3
    assert result["pagination"]["has_more"] is True
    assert result["pagination"]["offset"] == 0
    assert result["pagination"]["limit"] == 2

    # Get remaining activities
    result2 = service.get_activities(
        database_name="test_energy",
        offset=2,
        limit=2
    )

    assert len(result2["activities"]) == 1  # Only 1 left
    assert result2["pagination"]["has_more"] is False


def test_activity_search(service):
    """Test search finds known activities."""
    result = service.get_activities(
        database_name="test_energy",
        search_term="solar"
    )

    assert len(result["activities"]) == 1
    assert "solar" in result["activities"][0]["name"].lower()
    assert result["activities"][0]["code"] == "electricity_solar"


def test_activity_search_case_insensitive(service):
    """Test search is case insensitive."""
    result1 = service.get_activities(
        database_name="test_energy",
        search_term="COAL"
    )
    result2 = service.get_activities(
        database_name="test_energy",
        search_term="coal"
    )

    assert len(result1["activities"]) == len(result2["activities"])
    assert len(result1["activities"]) == 1


def test_activity_search_in_code(service):
    """Test search works on activity code."""
    result = service.get_activities(
        database_name="test_energy",
        search_term="electricity_"
    )

    # All activities have "electricity_" in their code
    assert len(result["activities"]) == 3


def test_get_activity_detail(service):
    """Test getting detailed activity information."""
    activity = service.get_activity_detail("test_energy", "electricity_coal")

    # Check basic properties
    assert activity["name"] == "Electricity, coal power plant"
    assert activity["code"] == "electricity_coal"
    assert activity["unit"] == "kWh"
    assert activity["location"] == "US"
    assert activity["database"] == "test_energy"

    # Check exchanges structure
    assert "exchanges" in activity
    assert "production" in activity["exchanges"]
    assert "technosphere" in activity["exchanges"]
    assert "biosphere" in activity["exchanges"]

    # Check production exchange (should have 1)
    assert len(activity["exchanges"]["production"]) == 1
    prod_exc = activity["exchanges"]["production"][0]
    assert prod_exc["amount"] == 1.0
    assert prod_exc["unit"] == "kWh"

    # Check biosphere exchanges (CO2 and water)
    bio_excs = activity["exchanges"]["biosphere"]
    assert len(bio_excs) == 2

    # Find CO2 exchange
    co2_exc = next(exc for exc in bio_excs if "Carbon dioxide" in exc["input_name"])
    assert co2_exc["amount"] == 1.5
    assert co2_exc["unit"] == "kg"
    assert co2_exc["input_database"] == "test_biosphere"


def test_get_activity_detail_with_technosphere(service):
    """Test activity with technosphere exchanges."""
    activity = service.get_activity_detail("test_energy", "electricity_grid")

    # Grid mix should have technosphere inputs (coal + solar)
    tech_excs = activity["exchanges"]["technosphere"]
    assert len(tech_excs) == 2

    # Check coal input
    coal_exc = next(exc for exc in tech_excs if "coal" in exc["input_name"].lower())
    assert coal_exc["amount"] == 0.5
    assert coal_exc["input_database"] == "test_energy"

    # Check solar input
    solar_exc = next(exc for exc in tech_excs if "solar" in exc["input_name"].lower())
    assert solar_exc["amount"] == 0.5


def test_get_projects(service):
    """Test getting list of projects."""
    projects = service.get_projects()

    # Should include our test project
    assert any(p["name"] == "test_web_browser" for p in projects)

    # Check structure
    test_project = next(p for p in projects if p["name"] == "test_web_browser")
    assert isinstance(test_project["num_databases"], int)
    assert isinstance(test_project["databases"], list)
    assert test_project["num_databases"] == 2
    assert "test_energy" in test_project["databases"]


def test_switch_project(service):
    """Test switching between projects."""
    # Get current project
    current = bd.projects.current

    # Should be test project
    assert current == "test_web_browser"

    # Switch should work
    result = service.switch_project("test_web_browser")
    assert result["success"] is True
    assert result["project"] == "test_web_browser"
    assert result["num_databases"] == 2
