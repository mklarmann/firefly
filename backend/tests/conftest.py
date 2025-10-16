"""Pytest configuration and fixtures."""

import pytest
import bw2data as bd
from tests.fixtures.create_test_project import create_minimal_test_project, TEST_PROJECT_NAME


@pytest.fixture(scope="session", autouse=True)
def setup_test_project():
    """Set up minimal test project once for all tests."""
    # Create test project if it doesn't exist
    if TEST_PROJECT_NAME not in bd.projects:
        create_minimal_test_project()

    # Switch to test project
    bd.projects.set_current(TEST_PROJECT_NAME)

    yield

    # Optionally clean up after all tests
    # bd.projects.delete_project(TEST_PROJECT_NAME, delete_dir=True)


@pytest.fixture
def test_project():
    """Ensure we're on the test project for each test."""
    bd.projects.set_current(TEST_PROJECT_NAME)
    return TEST_PROJECT_NAME
