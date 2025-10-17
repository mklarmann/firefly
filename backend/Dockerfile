# Backend Dockerfile for Brightway Firefly
FROM python:3.13-slim

# Set working directory
WORKDIR /app

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_SYSTEM_PYTHON=1

# Install system dependencies and uv
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && curl -LsSf https://astral.sh/uv/install.sh | sh

# Add uv to PATH
ENV PATH="/root/.local/bin:$PATH"

# Copy dependency files first for better caching
COPY pyproject.toml ./
# Copy uv.lock if it exists
COPY uv.lock* ./

# Install Python dependencies using uv
# Increase timeout for slow package downloads
RUN UV_HTTP_TIMEOUT=300 uv pip install -r pyproject.toml

# Copy application code
COPY app/ ./app/
COPY tests/ ./tests/

# Create Brightway directory
RUN mkdir -p /root/.local/share/Brightway3

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD python -c "import requests; requests.get('http://localhost:8000/health')" || exit 1

# Run the application
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
