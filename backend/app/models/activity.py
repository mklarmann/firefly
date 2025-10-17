"""Pydantic models for activities."""

from pydantic import BaseModel
from typing import List, Optional, Tuple, Dict


class Activity(BaseModel):
    """Basic activity model."""

    key: Tuple[str, str]  # (database, code)
    name: str
    code: str
    unit: str
    location: str
    database: str
    categories: Optional[List[str]] = None  # For biosphere flows


class PaginationMeta(BaseModel):
    """Pagination metadata."""

    offset: int
    limit: Optional[int]  # None means return all items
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


class ExchangeCreate(BaseModel):
    """Request model for creating a new exchange."""

    input_database: str
    input_code: str
    amount: float
    type: str  # 'technosphere', 'biosphere', 'production'
    unit: Optional[str] = None
    formula: Optional[str] = None
    uncertainty_type: Optional[int] = 0


class ExchangeUpdate(BaseModel):
    """Request model for updating an exchange."""

    amount: Optional[float] = None
    formula: Optional[str] = None
    uncertainty_type: Optional[int] = None


class ExchangeDeleteResponse(BaseModel):
    """Response model for exchange deletion."""

    success: bool
    message: str
    exchanges_remaining: int
