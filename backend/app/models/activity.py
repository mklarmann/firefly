"""Pydantic models for activities."""
from pydantic import BaseModel
from typing import List, Optional, Tuple, Dict, Any


class Activity(BaseModel):
    """Basic activity model."""
    key: Tuple[str, str]  # (database, code)
    name: str
    code: str
    unit: str
    location: str
    database: str


class PaginationMeta(BaseModel):
    """Pagination metadata."""
    offset: int
    limit: int
    total: int
    has_more: bool


class ActivityList(BaseModel):
    """Paginated activity list response."""
    activities: List[Activity]
    pagination: PaginationMeta


class Exchange(BaseModel):
    """Exchange model."""
    amount: float
    unit: str
    input_key: Optional[Tuple[str, str]]
    input_name: str
    input_database: str
    input_location: str
    formula: str
    uncertainty_type: int


class ExchangesByType(BaseModel):
    """Exchanges grouped by type."""
    production: List[Exchange]
    technosphere: List[Exchange]
    biosphere: List[Exchange]


class ActivityDetail(BaseModel):
    """Detailed activity model with exchanges."""
    key: Tuple[str, str]
    name: str
    code: str
    unit: str
    location: str
    comment: str
    database: str
    exchanges: ExchangesByType
    metadata: Dict[str, str]
