"""Pydantic models for databases."""

from pydantic import BaseModel
from typing import List


class Database(BaseModel):
    """Database model."""

    name: str
    num_activities: int
    depends: List[str]
    backend: str
