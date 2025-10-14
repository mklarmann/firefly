"""
Pydantic models for LCA calculations
"""

from pydantic import BaseModel, Field
from typing import List


class Method(BaseModel):
    """LCIA method information"""

    name: List[str] = Field(
        ..., description="Method tuple as list (e.g., ['IPCC 2021', 'climate change', 'GWP 100a'])"
    )
    display_name: str = Field(..., description="Human-readable method name")
    unit: str = Field(..., description="Impact unit (e.g., 'kg CO2-eq')")
    description: str = Field(default="", description="Method description")
    abbreviation: str = Field(default="", description="Method abbreviation")


class LCARequest(BaseModel):
    """Request to perform LCA calculation"""

    activity_database: str = Field(..., description="Database name")
    activity_code: str = Field(..., description="Activity code")
    amount: float = Field(..., gt=0, description="Amount of functional unit (must be positive)")
    method: List[str] = Field(
        ...,
        min_length=1,
        description="Impact method as list (e.g., ['IPCC 2021', 'climate change', 'GWP 100a'])",
    )
    top_contributions: int = Field(
        default=10, ge=1, le=100, description="Number of top contributors to return"
    )


class FunctionalUnit(BaseModel):
    """Functional unit information"""

    activity: List[str] = Field(..., description="Activity key as [database, code]")
    activity_name: str = Field(..., description="Activity name")
    amount: float = Field(..., description="Amount")
    unit: str = Field(..., description="Unit")


class MethodInfo(BaseModel):
    """Method information in results"""

    name: List[str] = Field(..., description="Method tuple as list")
    display_name: str = Field(..., description="Human-readable method name")
    unit: str = Field(..., description="Impact unit")
    description: str = Field(default="", description="Method description")


class LCAResults(BaseModel):
    """LCA calculation results"""

    total_score: float = Field(..., description="Total impact score")
    unit: str = Field(..., description="Impact unit")


class Contribution(BaseModel):
    """Activity contribution to total impact"""

    activity_key: List[str] = Field(..., description="Activity key as [database, code]")
    activity_name: str = Field(..., description="Activity name")
    database: str = Field(..., description="Database name")
    location: str = Field(default="", description="Activity location")
    contribution: float = Field(..., description="Absolute contribution to total impact")
    contribution_percent: float = Field(..., description="Contribution as percentage of total")


class LCAResponse(BaseModel):
    """Complete LCA calculation response"""

    functional_unit: FunctionalUnit
    method: MethodInfo
    results: LCAResults
    contributions: List[Contribution]


class ExchangesSummary(BaseModel):
    """Summary of activity exchanges"""

    production: int = Field(..., description="Number of production exchanges")
    technosphere: int = Field(..., description="Number of technosphere exchanges")
    biosphere: int = Field(..., description="Number of biosphere exchanges")


class ActivityExchangesSummary(BaseModel):
    """Activity exchanges summary response"""

    activity: List[str] = Field(..., description="Activity key as [database, code]")
    name: str = Field(..., description="Activity name")
    exchanges: ExchangesSummary
    total_exchanges: int = Field(..., description="Total number of exchanges")
