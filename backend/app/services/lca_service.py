"""
LCA Calculation Service

Provides Life Cycle Assessment calculation functionality using Brightway2.
Supports:
- Listing available LCIA methods
- Performing LCI (Life Cycle Inventory) calculations
- Performing LCIA (Life Cycle Impact Assessment) calculations
- Contribution analysis
"""

import bw2data as bd
import bw2calc as bc
from typing import Dict, List, Tuple
import logging

logger = logging.getLogger(__name__)


class LCACalculationService:
    """Service for performing LCA calculations using Brightway."""

    def get_methods(self) -> List[Dict]:
        """
        Get all available LCIA methods.

        Returns:
            List of dictionaries containing method information:
            - name: Method tuple (e.g., ('IPCC 2021', 'climate change', 'GWP 100a'))
            - display_name: Human-readable name
            - unit: Impact unit (e.g., 'kg CO2-eq')
            - description: Method description
        """
        methods = []

        try:
            for method in bd.methods:
                try:
                    method_obj = bd.Method(method)
                    metadata = method_obj.metadata

                    methods.append(
                        {
                            "name": list(method),  # Convert tuple to list for JSON serialization
                            "display_name": " - ".join(method),
                            "unit": metadata.get("unit", "unknown"),
                            "description": metadata.get("description", ""),
                            "abbreviation": metadata.get("abbreviation", ""),
                        }
                    )
                except Exception as e:
                    logger.warning(f"Could not load method {method}: {e}")
                    continue

        except Exception as e:
            logger.error(f"Failed to get methods: {e}")
            raise

        logger.info(f"Found {len(methods)} LCIA methods")
        return methods

    def calculate_lca(
        self,
        activity_key: Tuple[str, str],
        amount: float,
        method: Tuple[str, ...],
        top_contributions: int = 10,
    ) -> Dict:
        """
        Perform LCA calculation for given functional unit and method.

        Args:
            activity_key: (database, code) tuple identifying the activity
            amount: Amount of functional unit
            method: Impact method tuple (e.g., ('IPCC 2021', 'climate change', 'GWP 100a'))
            top_contributions: Number of top contributing activities to return

        Returns:
            Dictionary with LCA results including:
            - functional_unit: Information about the functional unit
            - method: Information about the impact method
            - results: Total impact score
            - contributions: Top contributing activities
        """
        try:
            # Get activity
            logger.info(f"Getting activity {activity_key}")
            activity = bd.get_activity(activity_key)

            # Prepare functional unit
            functional_unit = {activity: amount}

            # Get method metadata
            method_obj = bd.Method(method)
            method_metadata = method_obj.metadata
            unit = method_metadata.get("unit", "unknown")

            logger.info(
                f"Preparing LCA calculation for {amount} {activity.get('unit', '')} "
                f"of {activity.get('name', '')}"
            )
            logger.info(f"Using method: {' - '.join(method)}")

            # Create LCA object and calculate
            logger.info("Creating LCA object and calculating...")
            lca = bc.LCA(demand=functional_unit, method=method)
            lca.lci()
            lca.lcia()

            # Get total score
            total_score = lca.score
            logger.info(f"Total score: {total_score} {unit}")

            # Calculate contributions by activity
            logger.info(f"Calculating top {top_contributions} contributions...")
            contributions = self._calculate_contributions(lca, total_score, top_contributions)

            return {
                "functional_unit": {
                    "activity": list(activity_key),  # Convert tuple to list for JSON
                    "activity_name": activity.get("name", ""),
                    "amount": amount,
                    "unit": activity.get("unit", ""),
                },
                "method": {
                    "name": list(method),  # Convert tuple to list for JSON
                    "display_name": " - ".join(method),
                    "unit": unit,
                    "description": method_metadata.get("description", ""),
                },
                "results": {"total_score": float(total_score), "unit": unit},
                "contributions": contributions,
            }

        except Exception as e:
            logger.error(f"LCA calculation failed: {e}", exc_info=True)
            raise

    def _calculate_contributions(self, lca, total_score: float, top_n: int = 10) -> List[Dict]:
        """
        Calculate top N contributing activities.

        Args:
            lca: LCA calculation object with completed LCIA
            total_score: Total impact score for percentage calculation
            top_n: Number of top contributors to return

        Returns:
            List of dictionaries with contribution information
        """
        contributions = []

        try:
            # Use Brightway's built-in reverse_dict to map indices to activity keys
            reverse_activity_dict = lca.reverse_dict()

            # Get characterized inventory
            characterized_inventory = lca.characterized_inventory

            # Iterate through activities and calculate contributions
            for activity_index in lca.activity_dict.values():
                try:
                    # Get activity key from index using reverse dict
                    activity_key = reverse_activity_dict[activity_index]

                    # Get contribution for this activity (sum of all flows)
                    # characterized_inventory is a sparse matrix with flows x activities
                    contribution = characterized_inventory[:, activity_index].sum()

                    # Skip negligible contributions
                    if abs(contribution) < 1e-10:
                        continue

                    # Get activity details
                    try:
                        activity = bd.get_activity(activity_key)
                        activity_name = activity.get("name", "Unknown")
                        location = activity.get("location", "")
                        database = activity_key[0] if isinstance(activity_key, tuple) else ""
                    except Exception as e:
                        logger.warning(f"Could not get activity details for {activity_key}: {e}")
                        activity_name = f"Activity {activity_key}"
                        location = ""
                        database = ""

                    contributions.append(
                        {
                            "activity_key": (
                                list(activity_key)
                                if isinstance(activity_key, tuple)
                                else activity_key
                            ),
                            "activity_name": activity_name,
                            "database": database,
                            "location": location,
                            "contribution": float(contribution),
                            "contribution_percent": 0.0,  # Will be calculated below
                        }
                    )

                except Exception as e:
                    logger.warning(f"Could not process activity at index {activity_index}: {e}")
                    continue

            # Sort by absolute contribution (descending)
            contributions.sort(key=lambda x: abs(x["contribution"]), reverse=True)

            # Calculate percentages relative to total score
            if total_score != 0:
                for contrib in contributions:
                    contrib["contribution_percent"] = (contrib["contribution"] / total_score) * 100

            # Return top N
            top_contributions = contributions[:top_n]
            logger.info(f"Returning {len(top_contributions)} top contributors")

            return top_contributions

        except Exception as e:
            logger.error(f"Failed to calculate contributions: {e}", exc_info=True)
            return []

    def get_activity_exchanges_summary(self, activity_key: Tuple[str, str]) -> Dict:
        """
        Get a summary of activity exchanges for LCA setup.

        Args:
            activity_key: (database, code) tuple

        Returns:
            Dictionary with exchange counts and types
        """
        try:
            activity = bd.get_activity(activity_key)

            exchanges_by_type = {"production": 0, "technosphere": 0, "biosphere": 0}

            for exc in activity.exchanges():
                exc_type = exc.get("type", "technosphere")
                if exc_type in exchanges_by_type:
                    exchanges_by_type[exc_type] += 1

            return {
                "activity": list(activity_key),
                "name": activity.get("name", ""),
                "exchanges": exchanges_by_type,
                "total_exchanges": sum(exchanges_by_type.values()),
            }

        except Exception as e:
            logger.error(f"Failed to get exchanges summary: {e}")
            raise


# Global service instance for single-user mode
lca_service = LCACalculationService()
